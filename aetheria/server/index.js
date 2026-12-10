import express from 'express';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const db = new Database(path.join(__dirname,'aetheria.db'));
db.pragma('journal_mode = WAL');
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,email TEXT UNIQUE,pass TEXT,role TEXT DEFAULT 'player',banned INTEGER DEFAULT 0,premium INTEGER DEFAULT 0,created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS characters(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER,name TEXT, faction TEXT,class TEXT,gender TEXT,level INTEGER DEFAULT 1,xp INTEGER DEFAULT 0,gold INTEGER DEFAULT 1000,gems INTEGER DEFAULT 50,zone TEXT DEFAULT 'Greendale',last_save DATETIME DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT,actor INTEGER,action TEXT,details TEXT,created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS config(key TEXT PRIMARY KEY,value TEXT);
CREATE TABLE IF NOT EXISTS ad_claims(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER,day TEXT,count INTEGER DEFAULT 0,UNIQUE(user_id,day));`);

app.use(helmet({contentSecurityPolicy:false})); app.use(cors()); app.use(morgan('combined')); app.use(express.json({limit:'1mb'}));
app.use(express.static(path.join(__dirname,'../public')));
const JWT_SECRET=process.env.JWT_SECRET||'aetheria-dev-secret-change-in-production';
const auth=(req,res,next)=>{try{req.user=jwt.verify((req.headers.authorization||'').replace('Bearer ',''),JWT_SECRET);next()}catch{res.status(401).json({error:'Unauthorized'})}};
const admin=(req,res,next)=>{if(req.user.role!=='admin')return res.status(403).json({error:'Forbidden'});next()};

app.post('/api/auth/register',(req,res)=>{const {email,password,name,faction,characterClass,gender}=req.body||{}; if(!email||!password||password.length<8||!name)return res.status(400).json({error:'Valid email, name and 8+ character password required'}); try{const pass=bcrypt.hashSync(password,12);const info=db.prepare('INSERT INTO users(email,pass)VALUES(?,?)').run(email.toLowerCase(),pass);db.prepare('INSERT INTO characters(user_id,name,faction,class,gender)VALUES(?,?,?,?,?)').run(info.lastInsertRowid,name,faction||'Angel',characterClass||'Warrior',gender||'female');res.json({ok:true});}catch(e){res.status(409).json({error:'Email already registered'})}});
app.post('/api/auth/login',(req,res)=>{const {email,password}=req.body||{};const u=db.prepare('SELECT * FROM users WHERE email=?').get((email||'').toLowerCase());if(!u||u.banned||!bcrypt.compareSync(password||'',u.pass))return res.status(401).json({error:'Invalid credentials or account banned'});const c=db.prepare('SELECT * FROM characters WHERE user_id=?').get(u.id);const token=jwt.sign({id:u.id,role:u.role},JWT_SECRET,{expiresIn:'7d'});res.json({token,user:{email:u.email,role:u.role,premium:!!u.premium},character:c})});
app.get('/api/world',(req,res)=>res.json({zones:['Greendale','Ironcrag','Venomwood','Mistgrave','Frostpeak','Sunscorch Desert','Ashen Dominion','Tower of Eternity']}));
app.get('/api/me',auth,(req,res)=>{const u=db.prepare('SELECT id,email,role,premium,banned FROM users WHERE id=?').get(req.user.id);const c=db.prepare('SELECT * FROM characters WHERE user_id=?').get(req.user.id);if(!u||u.banned)return res.status(403).json({error:'Banned'});res.json({user:u,character:c})});
app.post('/api/character/save',auth,(req,res)=>{const {zone,gold,gems,xp,level}=req.body||{};db.prepare('UPDATE characters SET zone=?,gold=?,gems=?,xp=?,level=?,last_save=CURRENT_TIMESTAMP WHERE user_id=?').run(zone,gold,xp,level,req.user.id);res.json({ok:true})});
app.post('/api/ad/claim',auth,(req,res)=>{const u=db.prepare('SELECT premium FROM users WHERE id=?').get(req.user.id);const day=new Date().toISOString().slice(0,10);const row=db.prepare('SELECT * FROM ad_claims WHERE user_id=? AND day=?').get(req.user.id,day)||{count:0};if(!u.premium&&row.count>=8)return res.status(429).json({error:'Daily ad reward limit reached'});const count=row.count+1;if(row.count===0)db.prepare('INSERT INTO ad_claims(user_id,day,count)VALUES(?,?,1)').run(req.user.id,day);else db.prepare('UPDATE ad_claims SET count=? WHERE user_id=? AND day=?').run(count,req.user.id,day);if(!u.premium)db.prepare('UPDATE characters SET gems=gems+10 WHERE user_id=?').run(req.user.id);res.json({ok:true,gems:10,count,limit:8,premium:!!u.premium})});

app.get('/api/admin/stats',auth,admin,(req,res)=>{res.json({players:db.prepare('SELECT COUNT(*) n FROM users').get().n,characters:db.prepare('SELECT COUNT(*) n FROM characters').get().n,premium:db.prepare('SELECT COUNT(*) n FROM users WHERE premium=1').get().n,banned:db.prepare('SELECT COUNT(*) n FROM users WHERE banned=1').get().n,revenue:0,audit:db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 20').all()})});
app.get('/api/admin/users',auth,admin,(req,res)=>res.json(db.prepare('SELECT u.id,u.email,u.role,u.premium,u.banned,u.created_at,c.name,c.level,c.faction,c.class FROM users u LEFT JOIN characters c ON c.user_id=u.id ORDER BY u.id DESC').all()));
app.post('/api/admin/action',auth,admin,(req,res)=>{const {action,userId,value}=req.body||{};if(!['ban','unban','give-gems','give-gold','premium'].includes(action))return res.status(400).json({error:'Unknown action'});if(action==='ban'||action==='unban')db.prepare('UPDATE users SET banned=? WHERE id=?').run(action==='ban'?1:0,userId);else if(action==='premium')db.prepare('UPDATE users SET premium=? WHERE id=?').run(value?1:0,userId);else db.prepare(`UPDATE characters SET ${action==='give-gems'?'gems=gems+?':'gold=gold+?'} WHERE user_id=?`).run(Number(value)||0,userId);db.prepare('INSERT INTO audit(actor,action,details)VALUES(?,?,?)').run(req.user.id,action,JSON.stringify({userId,value}));res.json({ok:true})});
app.post('/api/admin/maintenance',auth,admin,(req,res)=>{const {message}=req.body||{};db.prepare('INSERT OR REPLACE INTO config(key,value)VALUES(?,?)').run('maintenance',message||'');db.prepare('INSERT INTO audit(actor,action,details)VALUES(?,?,?)').run(req.user.id,'maintenance',JSON.stringify({message}));res.json({ok:true})});

app.listen(process.env.PORT||3002,()=>console.log('AETHERIA server http://localhost:'+ (process.env.PORT||3002)));
