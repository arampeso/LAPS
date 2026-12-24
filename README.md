# LAPS

LAPS KI-Dashboard: Eine Firma bildet hier ihre Abteilungen ab und bekommt KI-Mitarbeiter. Bisher gibt es die Anmeldung, die Navigation und eine leere Teamübersicht.

## Starten

Du brauchst nur [Docker Desktop](https://www.docker.com/products/docker-desktop/). Führe im Projektordner aus:

```sh
docker compose up --build -d
docker compose exec app python -m app.create_user
```

Der zweite Befehl legt deinen Zugang an und ist nur beim ersten Mal nötig. Danach öffnest du <http://localhost:8000> und meldest dich an.

Mit `docker compose down` beendest du alles. Die Daten bleiben erhalten.

## Mehr

- [Entwicklung](docs/entwicklung.md): Aufbau, Tests und Betrieb auf einem Server
- [Commit-Dokumentation](docs/commits.md)
