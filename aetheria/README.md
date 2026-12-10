# AETHERIA

Modulares, mobiles MMORPG-Projekt mit Express-/SQLite-Server und portrait-orientierter Web-Oberfläche.

## Start

```bash
cd aetheria
npm install
npm start
```

Server: http://localhost:3002

## Enthaltene Kernsysteme

- Registrierung, Login, JWT-Sitzungen, gebannte Accounts
- Charakter mit Fraktion, Klasse, Geschlecht, Level, XP, Gold, Gems und Zone
- Persistente SQLite-Speicherung
- 8 Gebiete
- Kampfinteraktion und Spielzustand
- 9 Ausrüstungsslots und Fusion-UI
- Gem-Belohnungslimit 8/Tag
- DE/EN-Sprachumschaltung
- Sichere Admin-API mit Rollenprüfung und Audit-Log
- Admin-Befehle: sperren/entsperren, Gems/Gold, Premium, Wartung

## Noch externe Voraussetzungen

Diese Funktionen sind nicht vorgetäuscht, sondern benötigen echte Betreiberzugänge:

- Google Play Billing: Package-ID, Signing-Key, produktive In-App-Produkt-ID, Purchase-Validation/Server-Verification
- Google AdMob: App-ID, Rewarded-Ad-ID, Server-/Test-Geräte-Konfiguration
- Produktions-JWT-Geheimnis über `JWT_SECRET`
- Admin-Benutzerrolle in der Datenbank; kein öffentliches Standardpasswort
- Eigenes Android-Projekt, Signing-Keystore und Google-Play-Aufnahme
- Produktionsdatenbank-Backup und TLS/Reverse-Proxy (z. B. Nginx)

Für den Produktionsbetrieb muss `JWT_SECRET` gesetzt werden. Die SQLite-Datei liegt unter `server/aetheria.db`; Backups sollten während laufenden Betriebs mit SQLite-Mechanismen/WAL erstellt werden.
