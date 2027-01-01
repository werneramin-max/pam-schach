# Pam Schach

Schach-App für eingeladene Leute: Konten, Live-Partien, Elo und Rangliste.

## Einrichten

1. **Supabase:** Neues Projekt auf supabase.com anlegen, Region in Europa. Das Datenbank-Passwort gut aufheben.
2. **Datenbank:** Im *SQL Editor* den Inhalt von `supabase/schema.sql` einfügen und einmal ausführen. Unten erscheint der erste Einladungscode. Er wird nicht verschickt, also notieren. Danach genauso `etappe-2.sql`, `etappe-3.sql`, `etappe-4.sql`, `etappe-5.sql`, `etappe-6.sql`, `etappe-7.sql`, `etappe-8.sql`, `etappe-9.sql`, `etappe-10.sql`, `etappe-12.sql`, `etappe-13.sql`, `etappe-14.sql` und `etappe-15.sql` ausführen (`etappe-11.sql` gehört zum Coach, siehe unten).
3. **Zugprüfung:** Unter *Edge Functions* eine neue Funktion mit dem Namen `move` im Editor anlegen, `supabase/functions/move/index.ts` und als zweite Datei `push.ts` einfügen und veröffentlichen. In den Einstellungen der Funktion die JWT-Prüfung ausschalten, die Funktion prüft die Anmeldung selbst.
4. **E-Mail-Bestätigung:** Unter *Authentication*, Anbieter *Email*, „Confirm email“ ausschalten. Der Einladungscode schützt die Registrierung, und der eingebaute Mailversand ist stark begrenzt.
5. **Adresse eintragen:** Projekt-URL und öffentlichen Schlüssel („publishable“ oder „anon“) in `site/config.js` eintragen. Nie den „secret“- oder „service_role“-Schlüssel.
6. **Veröffentlichen:** Im GitHub-Repository unter *Settings > Pages* als Quelle „GitHub Actions“ wählen.

## Bots und Coach

Bots, Tipps und Analyse rechnet Stockfish.js (GPL-3.0, `site/vendor/stockfish`) im Browser. Die Elo der Bots ist geschätzt. Übungspartien ändern die Elo nie, die zwei Einstufungspartien einmalig.

**Frag Claude:** Der Knopf „Kopieren“ legt Frage, Stellung und die besten Züge in die Zwischenablage, zum Einfügen in die Claude-App. Das kostet nichts und braucht keinen Schlüssel.

**Coach zum Reden (abgeschaltet):** In `site/config.js` `COACH_CHAT` auf `true` stellen, `supabase/etappe-11.sql` ausführen, `supabase/functions/coach/index.ts` als Edge Function `coach` anlegen (JWT-Prüfung aus, wie bei `move`) und unter *Edge Functions → Secrets* den Schlüssel `ANTHROPIC_API_KEY` eintragen. Der Schlüssel gehört nie in dieses Repository. Grenzen: 30 Fragen pro Person und Tag, 300 pro Monat für alle, beides in `coach_take`. Solange eine Partie gegen Freunde oder eine gewertete Partie läuft, antwortet der Coach nicht. Gespeichert wird nur die Anzahl der Fragen. In der Testumgebung antwortet `dev/claude-attrappe.mjs`.

Gewertete Bot-Partien liegen in der Tabelle `bot_live`. Die Funktion `move` prüft jeden Zug und das Ergebnis, Coach und Zurücknehmen gibt es dort nicht. Die Züge des Bots rechnet weiter der Browser, ein absichtlich veränderter Browser könnte also schummeln.

## Testen

`cd dev && npm ci`, dann `PGRST=/pfad/zu/postgrest ./start.sh` (braucht Postgres, läuft als root) und in einem zweiten Terminal `node e2e.cjs <Einladungscode> <Bilderordner>` (braucht Playwright). `dev/server.mjs` ist eine Attrappe nur für lokale Tests.

## Aufgaben

`site/tasks.json` stammt aus `dev/make-tasks.mjs`: Schwache Bots spielen gegeneinander, die Engine sucht Stellungen mit genau einem guten Zug. Der größere Teil (`"l":1`) kommt aus der [Aufgabensammlung von Lichess](https://database.lichess.org/#puzzles) (CC0, gemeinfrei) und wurde mit `dev/pack-lichess.mjs` geprüft und verkleinert. `r` ist die Schwierigkeit, die Kennungen dürfen sich nicht ändern, daran hängt der Lernstand.

Die Aufgabe des Tages berechnet `daily()` in `site/tasks.js` aus dem Datum. Wer die Aufgabenliste ändert, ändert damit auch die Aufgabe von heute. „Aus deinen Fehlern“ füllt sich beim Analysieren beendeter Partien. Rätsel auf Zeit und Genauigkeit meldet der Browser, sie zählen nicht für die Elo.

## Pläne finden

`site/plan.js` liest eine ruhige Stellung und begründet einen Zug (offene Linie, schwacher Bauer, schlecht stehende Figur …). Jede Aussage wird auf dem Brett nachgeprüft. Daraus bauen `site/plans.js` die Übung und den Knopf „Plan“ (nur in Übungspartien mit Coach und auf dem Trainingsbrett) und `site/coach.js` seine Erklärungen. Die Stellungen in `site/plans.json` erzeugt `node dev/make-plans.mjs <Sekunden> <Datei>`, `node dev/pack-plans.mjs <Höchstzahl je Idee> <Dateien…>` prüft und mischt sie. Test: `node dev/e2e-plan.cjs <Einladungscode> <Bilderordner>`.

## Benachrichtigungen

Das Schlüsselpaar für Web Push erzeugt die Funktion `move` beim ersten Einschalten selbst und legt es in `push_keys` ab. Es gehört nicht ins Repo. Zugestellt wird nur über Google, Apple, Mozilla und Microsoft (Regel `push_host`). Wer die App gerade offen hat, bekommt keine Meldung. Auf dem iPhone geht es nur mit der App auf dem Home-Bildschirm.

## Zu zweit gegen einen Bot

Zwei Freunde ziehen abwechselnd, ohne Elo. Die Partie liegt in `team_games`, jeder Zug läuft über `move`. Den Bot rechnet der Browser, der gerade gezogen hat, nach acht Sekunden springt der andere ein. Tests: `node dev/e2e-duo.cjs` und `node dev/e2e-plus.cjs`.

## Passwort vergessen

Der Link kommt per E-Mail über Supabase. Dafür müssen dort unter Authentication zwei Dinge stimmen: die Site URL (Adresse der veröffentlichten App) und ein eigener SMTP-Zugang. Ohne SMTP verschickt Supabase nur an Mitglieder des Projekts.

## Ränge

Bauer (spielen), Springer (auch einladen), Dame (auch Ränge verteilen), König (Betreiber). Das älteste Konto ist König. Geprüft wird in der Datenbank, siehe `supabase/etappe-6.sql`.

## Zuschauen

Nur bestätigte Freunde dürfen zuschauen, bei Duellen müssen beide Spieler es erlauben. Übungs- und Einstufungspartien meldet der Browser über `share_bot`, das dient nur der Anzeige. Siehe `supabase/etappe-8.sql`.

## Zwei Stile

In den Einstellungen wählt man „Brett zuerst“ (`site/brett.css`) oder „Café Pam“ (`site/cafe.css`). Gemeinsames steht in `site/style.css`, die Startseite beider Stile in `site/home.js`, das Umschalten in `site/skin.js`. Test: `node dev/e2e-style.cjs <Code1,Code2> <Bilderordner>`. Die Schriften in `site/fonts` stehen unter der SIL Open Font License.

## Ohne Internet

`site/offline.js` lädt auf Wunsch alle Dateien aus `site/dateien.json` aufs Gerät, `site/sw.js` liefert sie ohne Netz aus. Ergebnisse warten in einer Liste und werden nachgetragen. Die Dateiliste schreibt `node dev/dateien.mjs`, das läuft auch bei jedem Veröffentlichen. Test: `dev/e2e-offline.cjs`.
