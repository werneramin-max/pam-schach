// Eroeffnungen von Pam Schach. Zuege in englischer Kurzform, nach dem Doppelpunkt die Erklaerung.
// Die id einer Variante nie aendern, daran haengt der Lernfortschritt.
const L = (id, name, text, moves) => ({ id, name, text, moves: moves.trim().split("\n").map((l) => { const [san, ...t] = l.trim().split(": "); return { san, text: t.join(": ") }; }) });
export const OPENINGS = [
  { id: "italienisch", name: "Italienisch", color: "w", icon: "b", start: "gegen 1.e4 e5",
    text: "Schnell entwickeln, früh rochieren und auf f7 schielen, den schwächsten Punkt bei Schwarz.",
    lines: [
      L("it-ruhig", "Ruhiger Aufbau", "Die Hauptvariante: erst alles entwickeln, dann mit d4 im Zentrum angreifen.", `
        e4: Der Bauer besetzt das Zentrum und öffnet Linien für Läufer und Dame.
        e5: Schwarz hält im Zentrum dagegen.
        Nf3: Der Springer kommt heraus und greift gleich den Bauern e5 an.
        Nc6: Schwarz deckt e5.
        Bc4: Der italienische Läufer. Er zielt auf f7, das nur vom König gedeckt ist.
        Bc5: Schwarz macht es genauso.
        c3: Bereitet den Vorstoß d4 vor. Schlägt Schwarz dort, nimmst du mit dem c-Bauern zurück.
        Nf6: Der Springer greift deinen Bauern e4 an.
        d3: Deckt e4 und lässt den Läufer von c1 frei. Mit d4 wartest du noch.
        d6: Schwarz sichert e5.
        O-O: Der König steht sicher, der Turm kommt ins Spiel.
        O-O
        Re1: Der Turm stützt e4. So wird d4 später stärker.
        a6: Schwarz schafft dem Läufer ein Rückzugsfeld auf a7.
        Bb3: Der Läufer weicht aus, bevor Schwarz ihn mit Sa5 oder b5 belästigt.
        Ba7
        h3: Verhindert die lästige Fesselung durch Lg4. Dein Plan danach: den anderen Springer über d2 und f1 nach g3 bringen, dann d4.`),
      L("it-zweispringer", "Schwarz spielt früh Sf6", "Schwarz greift e4 sofort an. Du bleibst bei deinem ruhigen Aufbau.", `
        e4: Wie immer zuerst ins Zentrum.
        e5
        Nf3: Entwickelt und greift e5 an.
        Nc6
        Bc4: Der Läufer schaut nach f7.
        Nf6: Statt Lc5 greift Schwarz gleich e4 an.
        d3: Einfach decken. Du musst hier nichts erzwingen.
        Be7: Eine zurückhaltende Aufstellung.
        O-O: Den König zuerst in Sicherheit bringen.
        O-O
        Re1: Stützt e4 und bereitet c3 mit d4 vor.
        d6
        c3: Jetzt droht der Vorstoß d4. Dein Läufer bekommt außerdem das Feld c2.`),
      L("it-sd4", "Die Falle mit Sd4", "Schwarz bietet dir e5 an. Wer gierig zugreift, gerät in Schwierigkeiten.", `
        e4: Ins Zentrum.
        e5
        Nf3: Greift e5 an.
        Nc6
        Bc4: Entwickelt den Läufer.
        Nd4: Eine Falle! Nach Sxe5 kommt Dg5 mit Doppelangriff auf Springer und g2.
        Nxd4: Einfach den Springer tauschen. Schwarz hat eine Figur zweimal gezogen, du bist in der Entwicklung vorn.
        exd4: Der schwarze Bauer steht nun vorgeschoben auf d4.
        O-O: Ruhig weiterspielen und den König sichern.
        d6
        c3: Greift den vorgeschobenen Bauern an.
        dxc3
        Nxc3: Du hast die schnellere Entwicklung und das stärkere Zentrum.`),
      L("it-philidor", "Schwarz deckt mit d6", "Die Philidor-Verteidigung: fest, aber etwas eng. Du nimmst dir das Zentrum.", `
        e4: Ins Zentrum.
        e5
        Nf3: Greift e5 an.
        d6: Schwarz deckt mit dem Bauern und sperrt dabei den eigenen Läufer ein.
        d4: Sofort das Zentrum angreifen, solange Schwarz eng steht.
        exd4
        Nxd4: Der Springer steht stark in der Mitte.
        Nf6: Greift e4 an.
        Nc3: Deckt e4 und entwickelt eine Figur.
        Be7
        Be2: Schlicht und gut. Die Rochade ist frei.
        O-O
        O-O: Du hast mehr Platz. Dein nächster Plan ist f4 oder Le3 mit Dd2.`),
      L("it-russisch", "Russisch: Schwarz spielt Sf6", "Schwarz greift zurück an, statt e5 zu decken.", `
        e4: Ins Zentrum.
        e5
        Nf3: Greift e5 an.
        Nf6: Schwarz greift seinerseits e4 an.
        Nxe5: Der Bauer ist zunächst frei.
        d6: Der richtige Zug. Schwarz vertreibt erst deinen Springer.
        Nf3: Zurück auf ein gutes Feld.
        Nxe4: Jetzt holt sich Schwarz den Bauern zurück.
        d4: Nimmt Platz und öffnet den Läufer.
        d5
        Bd3: Greift den Springer auf e4 an.
        Be7
        O-O: Alles steht gut. Als Nächstes kommt c4 oder Te1 gegen den Springer auf e4.`),
      L("it-russisch-falle", "Russisch: der schnelle Fehler", "Schlägt Schwarz sofort auf e4 zurück, kostet das am Ende die Dame.", `
        e4: Ins Zentrum.
        e5
        Nf3: Greift e5 an.
        Nf6
        Nxe5: Den Bauern nehmen.
        Nxe4: Zu früh! Schwarz hätte erst d6 spielen müssen.
        Qe2: Greift den Springer an und stellt die Dame gegenüber dem König auf.
        Nf6: Der Springer rennt weg, und genau das ist der Fehler.
        Nc6+: Abzugsschach! Die Dame gibt Schach, und der Springer greift die schwarze Dame an. Du gewinnst sie.`),
    ] },
  { id: "damengambit", name: "Damengambit", color: "w", icon: "q", start: "mit 1.d4",
    text: "Mit c4 den Bauern d5 angreifen und das Zentrum gewinnen. Den angebotenen Bauern bekommst du fast immer zurück.",
    lines: [
      L("dg-abgelehnt", "Abgelehnt mit e6", "Die häufigste Antwort: Schwarz hält d5 fest, steht aber mit dem Läufer c8 etwas eng.", `
        d4: Besetzt das Zentrum. Die Dame deckt den Bauern gleich mit.
        d5
        c4: Das Damengambit: Angriff auf d5 von der Seite.
        e6: Schwarz deckt d5, sperrt aber den Läufer auf c8 ein.
        Nc3: Noch mehr Druck auf d5.
        Nf6
        Bg5: Fesselt den Springer, der d5 deckt.
        Be7: Hebt die Fesselung auf.
        e3: Deckt c4 und lässt den Läufer von f1 heraus. Der andere Läufer ist schon draußen, gut so.
        O-O
        Nf3: Entwickeln und die Rochade vorbereiten.
        Nbd7
        Rc1: Der Turm stellt sich auf die c-Linie, die sich bald öffnet.
        c6
        Bd3: Alles ist entwickelt. Jetzt rochierst du und spielst später auf e4 oder cxd5.`),
      L("dg-angenommen", "Angenommen: Schwarz schlägt c4", "Schwarz nimmt den Bauern. Du holst ihn ganz in Ruhe zurück.", `
        d4: Ins Zentrum.
        d5
        c4: Bietet den Bauern an.
        dxc4: Schwarz greift zu.
        e3: Öffnet den Läufer, der den Bauern auf c4 zurückholt.
        Nf6
        Bxc4: Der Bauer ist zurück, und der Läufer steht aktiv.
        e6
        Nf3: Entwickeln und rochieren.
        c5: Schwarz greift dein Zentrum an.
        O-O: Erst der König. Den Druck auf d4 hältst du aus.
        a6: Schwarz will mit b5 den Läufer vertreiben.
        a4: Verhindert b5. Danach kommen De2 und Td1.`),
      L("dg-gierig", "Schwarz klammert sich an den Bauern", "Mit b5 will Schwarz den Bauern behalten. Das kannst du bestrafen.", `
        d4: Ins Zentrum.
        d5
        c4: Das Gambit.
        dxc4
        e3: Greift c4 an.
        b5: Gierig. Schwarz deckt den Bauern, schwächt aber die lange Diagonale nach a8.
        a4: Greift sofort die Bauernkette an.
        c6: Stützt b5.
        axb5: Öffnet die Linie.
        cxb5
        Qf3: Die Dame greift den Turm auf a8 an, und er kann nicht weg. Schwarz verliert mindestens eine Figur.`),
      L("dg-slawisch", "Slawisch mit c6", "Schwarz deckt d5 mit dem c-Bauern und hält den Läufer c8 frei.", `
        d4: Ins Zentrum.
        d5
        c4: Druck auf d5.
        c6: Deckt d5, ohne den Läufer einzusperren.
        Nf3: Entwickeln, ohne dich festzulegen.
        Nf6
        Nc3: Mehr Druck auf d5.
        dxc4: Jetzt will Schwarz mit b5 den Bauern halten.
        a4: Verhindert b5. Merk dir diesen Zug.
        Bf5: Der Läufer kommt heraus.
        e3: Macht den Weg zum Bauern c4 frei.
        e6
        Bxc4: Bauer zurück, gute Entwicklung.
        Bb4
        O-O: Du stehst sicher. Der Plan ist De2 und dann e4.`),
      L("dg-elefant", "Vorsicht, Elefantenfalle", "Ein Bauer auf d5 sieht umsonst aus. Er ist es nicht!", `
        d4: Ins Zentrum.
        d5
        c4: Das Gambit.
        e6
        Nc3: Druck auf d5.
        Nf6
        Bg5: Fesselt den Springer.
        Nbd7: Hier lauert die Falle. Nach cxd5 exd5 Sxd5 schlägt Schwarz trotz Fesselung auf d5, gibt nach Lxd8 mit Lb4 Schach und gewinnt eine Figur.
        e3: Einfach ruhig weiterentwickeln. Der König braucht Luft, dann ist die Falle entschärft.
        Be7
        Nf3: Alles normal, und du stehst gut. Weiter geht es mit Tc1, Ld3 und Rochade.`),
    ] },
  { id: "carokann", name: "Caro-Kann", color: "b", icon: "p", start: "gegen 1.e4",
    text: "Mit c6 und d5 ein festes Zentrum bauen. Anders als in vielen Verteidigungen bleibt der Läufer c8 dabei frei.",
    lines: [
      L("ck-klassisch", "Klassische Variante", "Die Hauptvariante: Du tauschst in der Mitte und entwickelst den Läufer mit Angriff.", `
        e4: Weiß nimmt das Zentrum.
        c6: Bereitet d5 vor. Schlägt Weiß dort, nimmst du mit dem c-Bauern zurück.
        d4
        d5: Jetzt greifst du e4 an.
        Nc3: Weiß deckt.
        dxe4: Nimm den Bauern, damit deine Figuren Platz bekommen.
        Nxe4
        Bf5: Der Läufer kommt mit Angriff auf den Springer heraus, noch vor e6.
        Ng3: Der Springer weicht aus und greift an.
        Bg6: Zurück auf ein sicheres Feld.
        h4: Weiß will den Läufer mit h5 einsperren.
        h6: Schafft das Rückzugsfeld h7. Diesen Zug darfst du nicht vergessen.
        Nf3
        Nd7: Verhindert, dass der Springer nach e5 springt.
        h5
        Bh7: Genau dafür war h6 da.
        Bd3
        Bxd3: Tausche den Läufer, seine Arbeit ist getan.
        Qxd3
        e6: Festes Zentrum, keine Schwächen. Weiter mit dem Springer nach f6, dem Läufer nach e7 und der Rochade.`),
      L("ck-vorstoss", "Vorstoß mit e5", "Weiß macht das Zentrum zu. Du bringst den Läufer heraus und greifst später mit c5 an.", `
        e4
        c6: Bereitet d5 vor.
        d4
        d5: Angriff auf e4.
        e5: Weiß schiebt vorbei und nimmt sich Raum.
        Bf5: Wichtig: erst der Läufer, dann e6. Sonst ist er eingesperrt.
        Nf3
        e6: Jetzt steht deine Bauernkette fest.
        Be2
        Nd7: Bereitet den Vorstoß c5 vor.
        O-O
        Ne7: Nach e7, denn auf f6 würde der Bauer e5 ihn schlagen. Als Nächstes greifst du mit c5 an.`),
      L("ck-abtausch", "Abtauschvariante", "Weiß tauscht früh. Die Stellung ist ausgeglichen und leicht zu spielen.", `
        e4
        c6: Bereitet d5 vor.
        d4
        d5: Angriff auf e4.
        exd5
        cxd5: Mit dem c-Bauern zurück. So bleibt dein Zentrum stark.
        Bd3: Verhindert, dass dein Läufer nach f5 kommt.
        Nc6: Entwickelt und greift d4 an.
        c3: Weiß deckt.
        Nf6: Auch der zweite Springer kommt heraus.
        Bf4
        Bg4: Der Läufer geht eben nach g4.
        Qb3: Greift b7 an, weil der Läufer weg ist.
        Qd7: Deckt b7 ganz bequem. Danach e6, Ld6 und Rochade.`),
      L("ck-panow", "Panow-Angriff mit c4", "Weiß öffnet die Stellung und spielt auf Angriff. Du entwickelst dich solide.", `
        e4
        c6: Bereitet d5 vor.
        d4
        d5: Angriff auf e4.
        exd5
        cxd5: Mit dem c-Bauern zurück.
        c4: Weiß greift d5 an.
        Nf6: Deckt d5 und entwickelt.
        Nc3
        e6: Stützt d5 noch einmal. Hier ist das wichtiger als der freie Läufer.
        Nf3
        Be7: Bereitet die Rochade vor.
        cxd5
        Nxd5: Der Springer steht stark vor dem einzelnen Bauern auf d4. Diesen Bauern greifst du später an.`),
      L("ck-springer", "Zweispringer-System", "Weiß entwickelt erst beide Springer. Du fesselst einen davon.", `
        e4
        c6: Bereitet d5 vor.
        Nc3
        d5: Angriff auf e4.
        Nf3
        Bg4: Fesselt den Springer an die Dame.
        h3: Weiß fragt den Läufer, was er will.
        Bxf3: Tauschen ist hier am einfachsten.
        Qxf3
        e6: Nun ist der andere Läufer frei, und deine Bauern stehen fest auf hellen Feldern. Weiter mit Sf6 und Sbd7.`),
    ] },
  { id: "slawisch", name: "Slawisch", color: "b", icon: "n", start: "gegen 1.d4",
    text: "Derselbe Aufbau wie im Caro-Kann: c6 und d5, ein festes Zentrum und ein freier Läufer.",
    lines: [
      L("sl-haupt", "Hauptvariante", "Du nimmst den Bauern c4 und bringst in Ruhe den Läufer heraus.", `
        d4
        d5: Halte im Zentrum dagegen.
        c4: Das Damengambit.
        c6: Deckt d5 und lässt den Läufer c8 frei.
        Nf3
        Nf6: Entwickeln und d5 ein weiteres Mal decken.
        Nc3
        dxc4: Jetzt lohnt sich das Schlagen, denn du drohst, den Bauern mit b5 zu halten.
        a4: Weiß verhindert b5, schwächt aber das Feld b4.
        Bf5: Der Läufer kommt heraus und kontrolliert e4.
        e3
        e6: Öffnet den zweiten Läufer.
        Bxc4
        Bb4: Nutzt das schwache Feld b4 und fesselt den Springer.
        O-O
        O-O: Beide Könige sind sicher, deine Figuren stehen gut. Weiter mit Sbd7.`),
      L("sl-abtausch", "Abtausch auf d5", "Eine symmetrische Stellung. Entwickle einfach alles auf gute Felder.", `
        d4
        d5: Ins Zentrum.
        c4
        c6: Deckt d5.
        cxd5
        cxd5: Mit dem c-Bauern zurück.
        Nc3
        Nf6: Entwickeln.
        Nf3
        Nc6: Hier darf der Springer nach c6, weil dort kein Bauer mehr steht.
        Bf4
        Bf5: Auch dein Läufer kommt vor e6 heraus.
        e3
        e6: Alles frei und stabil. Weiter mit Ld6 und Rochade.`),
      L("sl-ruhig", "Ruhig mit e3", "Weiß deckt c4 gleich. Du bekommst dafür sofort ein gutes Feld für den Läufer.", `
        d4
        d5: Ins Zentrum.
        c4
        c6: Deckt d5.
        Nf3
        Nf6: Entwickeln.
        e3: Weiß sperrt den eigenen Läufer ein.
        Bf5: Deiner kommt dagegen heraus.
        Nc3
        e6: Festes Zentrum.
        Nh4: Weiß jagt den Läufer.
        Bg6: Lass ihn ruhig tauschen.
        Nxg6
        hxg6: Dein Turm bekommt die offene h-Linie. Weiter mit Sbd7 und Ld6.`),
      L("sl-springer", "Früher Springer c3", "Weiß spielt Sc3 und e3. Du schlägst c4 im richtigen Moment und breitest dich am Damenflügel aus.", `
        d4
        d5: Ins Zentrum.
        c4
        c6: Deckt d5.
        Nc3
        Nf6: Entwickeln.
        e3
        e6: Hier baust du dich fest auf.
        Nf3
        Nbd7: Unterstützt den späteren Vorstoß c5.
        Bd3: Der Läufer hat gezogen, und genau darauf hast du gewartet.
        dxc4: Jetzt muss er ein zweites Mal ziehen.
        Bxc4
        b5: Gewinnt Raum und greift den Läufer an. Danach kommt dein Läufer nach b7.`),
      L("sl-london", "Gegen das London-System", "Viele spielen Lf4 statt c4. Du greifst d4 und b2 an.", `
        d4
        d5: Ins Zentrum.
        Bf4: Das London-System: Weiß baut sich immer gleich auf.
        Nf6: Entwickeln.
        e3
        c5: Hier geht c5 in einem Zug. Das greift d4 an.
        Nf3
        Nc6: Mehr Druck auf d4.
        c3: Weiß stützt d4.
        Qb6: Die Dame greift b2 an, weil der Läufer weg ist. Das ist die Schwäche des London-Systems.`),
    ] },
];
