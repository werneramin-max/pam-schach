// Eroeffnungen von Pam Schach. Zuege in englischer Kurzform, nach dem Doppelpunkt die Erklaerung.
// Die id einer Variante nie aendern, daran haengt der Lernfortschritt.
const L = (id, name, text, moves) => ({ id, name, text, moves: moves.trim().split(/\n|\|/).map((l) => { const [san, ...t] = l.trim().split(": "); return { san, text: t.join(": ") }; }) });
const ALT = [
  { id: "italienisch", name: "Italienisch", color: "w", icon: "b", level: "Leicht", start: "gegen 1.e4 e5",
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
  { id: "damengambit", name: "Damengambit", color: "w", icon: "q", level: "Mittel", start: "mit 1.d4",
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
  { id: "carokann", name: "Caro-Kann", color: "b", icon: "p", level: "Leicht", start: "gegen 1.e4",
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
  { id: "slawisch", name: "Slawisch", color: "b", icon: "n", level: "Mittel", start: "gegen 1.d4",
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
// ---- Gemeinsame Anfaenge, damit gleiche Zuege ueberall gleich erklaert sind
const E4 = "e4: Der Bauer besetzt das Zentrum und öffnet Läufer und Dame den Weg.", D4 = "d4: Der Bauer besetzt das Zentrum und ist von der Dame gedeckt.";
const SP = `${E4}|e5|Nf3: Greift den Bauern e5 an.|Nc6: Schwarz deckt e5.|Bb5: Der spanische Läufer. Er drückt auf den Springer, der e5 deckt.`;
const SP4 = `${SP}|a6: Schwarz fragt den Läufer, was er will.|Ba4: Er zieht sich zurück und behält den Druck auf c6.`;
const SP5 = `${SP4}|Nf6|O-O: König in Sicherheit. Der Bauer e4 ist nur scheinbar ungedeckt.`;
const SC = `${E4}|e5|Nf3: Greift den Bauern e5 an.|Nc6|d4: Du öffnest das Zentrum sofort.|exd4|Nxd4: Der Springer steht stark in der Mitte.`;
const WI = `${E4}|e5|Nc3: Deckt e4 und hält den f-Bauern frei. Der soll gleich nach f4.`;
const WI4 = `${WI}|Nf6|f4: Der Angriff auf e5, die Idee der Wiener Partie.`;
const LO = `${D4}|d5|Bf4: Der London-Läufer. Er kommt heraus, bevor e3 ihn einsperren würde.`;
const LO5 = `${LO}|Nf6|e3: Stützt d4 und öffnet den anderen Läufer.|c5|c3: Hält das Zentrum fest. So entsteht deine Bauernkette b2, c3, d4.`;
const EN = "c4: Du kämpfst vom Flügel aus um das Feld d5.";
const EN4 = `${EN}|e5|Nc3: Noch eine Figur für d5.|Nf6|Nf3: Greift e5 an.|Nc6|g3: Der Läufer soll nach g2 und von dort auf d5 schauen.`;
const GS = `${E4}|c5: Sizilianisch. Schwarz kämpft mit dem c-Bauern um d4.`;
const GSD = `${GS}|Nf3: Bereitet d4 vor.|d6|d4: Das Zentrum öffnen, solange du schneller entwickelt bist.|cxd4|Nxd4: Der Springer beherrscht die Mitte.|Nf6|Nc3: Deckt e4.`;
const KA = `${D4}|Nf6|c4: Nimmt Platz und das Feld d5 ins Visier.|e6|g3: Das Katalanische. Der Läufer kommt auf die lange Diagonale.`;
const KA5 = `${KA}|d5|Bg2: Der Läufer schaut jetzt quer übers ganze Brett.|Be7|Nf3: Entwickelt und stützt d4.|O-O|O-O: König in Sicherheit.`;
const SI = "e4|c5: Du greifst d4 vom Flügel aus an. Die Stellung wird unsymmetrisch, das gibt Gewinnchancen.";
const NA = `${SI}|Nf3|d6: Nimmt dem weißen Springer später das Feld e5 und öffnet den Läufer.|d4|cxd4: Flügelbauer gegen Zentrumsbauer, ein guter Tausch.|Nxd4|Nf6: Greift e4 an.|Nc3|a6: Der Najdorf-Zug. Kein Springer und kein Läufer kommt mehr nach b5.`;
const FR = "e4|e6: Du bereitest d5 vor.|d4|d5: Greift e4 sofort an.";
const FRN = `${FR}|Nc3|Nf6: Mehr Druck auf e4.`;
const SK = "e4|d5: Du greifst den Bauern e4 sofort an.|exd5|Qxd5: Die Dame holt den Bauern zurück.";
const EE = "e4|e5: Du nimmst dir deinen Teil vom Zentrum.", EEN = `${EE}|Nf3|Nc6: Deckt e5 und entwickelt eine Figur.`;
const EES = `${EEN}|d4|exd4: Tauschen ist hier am einfachsten.|Nxd4|Nf6: Entwickelt mit Angriff auf e4.`;
const DA = "d4|d5: Du besetzt das Zentrum.|c4|e6: Deckt d5 und öffnet den Läufer f8.", DAN = `${DA}|Nc3|Nf6: Deckt d5 noch einmal.`;
const KI = "d4|Nf6: Verhindert, dass Weiß gleich e4 spielt.", KIC = `${KI}|c4|g6: Der Läufer soll nach g7 auf die lange Diagonale.|Nc3|Bg7: Von hier aus drückt er auf d4.|e4|d6: Stoppt e5. Weiß darf das Zentrum haben, du greifst es gleich an.`;
const KIN = `${KIC}|Nf3|O-O: Erst der König, dann der Angriff.|Be2|e5: Jetzt greifst du das Zentrum an.`;
const NI = "d4|Nf6: Verhindert e4.|c4|e6: Macht den Läufer f8 frei.", NIB = `${NI}|Nc3|Bb4: Der Nimzo-Läufer fesselt den Springer. So kommt Weiß nicht zu e4.`;
const GR = "d4|Nf6: Verhindert e4.|c4|g6: Bereitet den Läufer auf g7 vor.|Nc3|d5: Der Grünfeld-Zug. Du lässt Weiß das Zentrum bauen und greifst es dann an.";
const GRT = `${GR}|cxd5|Nxd5: Zurücknehmen.|e4|Nxc3: Tauschen statt weglaufen.|bxc3|Bg7: Der Läufer zielt genau auf das weiße Zentrum.`;
const AN = "d4|d5: Du besetzt das Zentrum.|c4|dxc4: Du nimmst an. Behalten willst du den Bauern nicht, du gewinnst Zeit zum Entwickeln.";
const NEU = [
  { id: "spanisch", name: "Spanisch", color: "w", icon: "b", level: "Mittel", start: "gegen 1.e4 e5",
    text: "Der große Klassiker. Du setzt den Springer c6 unter Druck und baust in Ruhe ein starkes Zentrum auf.",
    lines: [
      L("sp-haupt", "Hauptvariante", "Der geschlossene Spanier: langsam aufbauen, dann kommt d4.", `${SP5}|Be7|Re1: Jetzt ist e4 wirklich gedeckt, und Lxc6 mit Sxe5 wird zur Drohung.|b5: Schwarz vertreibt den Läufer.|Bb3: Hier zielt er auf f7.|d6|c3: Bereitet d4 vor und gibt dem Läufer das Feld c2.|O-O|h3: Verhindert Lg4. Als Nächstes kommt d4.`),
      L("sp-berlin", "Berliner Verteidigung", "Schwarz nimmt e4. Du holst den Bauern ganz einfach zurück.", `${SP}|Nf6: Schwarz greift e4 an.|O-O: Du lässt den Bauern stehen, denn du bekommst ihn wieder.|Nxe4|Re1: Der Turm greift den Springer an.|Nd6: Der Springer flieht und greift deinen Läufer an.|Nxe5: Da ist der Bauer wieder.|Be7|Bf1: Der Läufer geht aus dem Angriff und steht hier völlig sicher.|Nxe5|Rxe5: Zurücknehmen. Der Turm steht aktiv.|O-O|d4: Du hast das Zentrum und das leichtere Spiel.`),
      L("sp-steinitz", "Schwarz deckt mit d6", "Fest, aber eng. Du nimmst dir das Zentrum.", `${SP}|d6: Deckt e5, sperrt aber den Läufer f8 ein.|d4: Sofort das Zentrum angreifen.|Bd7|Nc3: Deckt e4 und entwickelt.|Nf6|O-O: König in Sicherheit.|Be7|Re1: Stützt e4.|exd4: Schwarz gibt das Zentrum auf.|Nxd4: Du hast deutlich mehr Platz.`),
      L("sp-arche", "Vorsicht, Arche-Noah-Falle", "Ein zu frühes d4 kann hier den Läufer kosten. Mit c3 bist du sicher.", `${SP4}|d6|c3: Wichtig! Der Läufer braucht das Feld c2. Sonst fangen ihn die Bauern mit b5, c5 und c4 ein.|Bd7|d4: Jetzt ist der Vorstoß richtig. Schlägt Schwarz, nimmst du mit dem c-Bauern zurück.|Nf6|O-O: Nimmt Schwarz auf e4, kommt Te1 mit starkem Spiel.`),
      L("sp-offen", "Offener Spanier", "Schwarz schlägt auf e4 und will den Bauern kurz behalten.", `${SP5}|Nxe4|d4: Öffnet die Stellung, solange der schwarze König in der Mitte steht.|b5|Bb3: Der Läufer schaut auf d5 und f7.|d5|dxe5: Der Bauer ist zurück, und e5 nimmt Schwarz das Feld f6.|Be6|c3: Macht dem Läufer Platz auf c2.|Be7|Nbd2: Greift den starken Springer auf e4 an.`),
    ] },
  { id: "schottisch", name: "Schottisch", color: "w", icon: "n", level: "Leicht", start: "gegen 1.e4 e5",
    text: "Gleich im dritten Zug das Zentrum öffnen. Wenig Theorie, viel Platz, freies Spiel.",
    lines: [
      L("sc-klassisch", "Klassisch mit Lc5", "Schwarz greift deinen Springer an. Du deckst ihn und entwickelst weiter.", `${SC}|Bc5: Greift den Springer an.|Be3: Deckt ihn und droht selbst mit Sxc6.|Qf6: Noch ein Angreifer auf d4.|c3: Noch ein Verteidiger.|Nge7|Bc4: Zielt auf f7.|Ne5: Greift den Läufer an.|Be2: Ruhig zurück. Bald kommt f4 und vertreibt den Springer.|Qg6|O-O: Nimmt die Dame auf e4, bekommst du viel Entwicklung für den Bauern.`),
      L("sc-mieses", "Mieses-Variante mit Sf6", "Du jagst den Springer mit dem e-Bauern.", `${SC}|Nf6: Greift e4 an.|Nxc6: Tauschen, damit gleich e5 kommt.|bxc6|e5: Greift den Springer an.|Qe7: Fesselt deinen Bauern an den König.|Qe2: Deckt ihn und löst die Fesselung auf.|Nd5|c4: Vertreibt den Springer noch einmal.|Nb6|Nc3: Entwickelt. Du hast mehr Raum, Schwarz steht unbequem.`),
      L("sc-dame", "Schwarz spielt früh Dh4", "Die Dame holt einen Bauern und gerät ins Abseits.", `${SC}|Qh4: Greift e4 an, kommt aber sehr früh heraus.|Nc3: Deckt e4 und entwickelt.|Bb4|Be2: Du gibst den Bauern her und wirst dafür schneller fertig.|Qxe4|Nb5: Greift c7 an und droht dort eine Gabel.|Bxc3+|bxc3: Zurücknehmen.|Kd8: Der König muss c7 decken und kann nie mehr rochieren.|O-O: Du stehst sicher, der schwarze König nicht. Das ist mehr wert als ein Bauer.`),
      L("sc-tausch", "Schwarz tauscht auf d4", "Deine Dame steht mitten auf dem Brett, und niemand kann sie ärgern.", `${SC}|Nxd4|Qxd4: Sonst ist eine frühe Dame riskant. Hier fehlt Schwarz der Springer, der sie angreifen könnte.|d6|Nc3: Entwickelt und deckt e4.|Nf6|Bg5: Der Läufer drückt auf den Springer.|Be7|O-O-O: Der Turm steht sofort auf der d-Linie.|O-O|f4: Jetzt rollen die Bauern gegen den König.`),
    ] },
  { id: "wiener", name: "Wiener Partie", color: "w", icon: "q", level: "Leicht", start: "gegen 1.e4 e5",
    text: "Erst der Springer nach c3, dann f4. Angriff mit wenig Theorie, und viele Gegner kennen sie nicht.",
    lines: [
      L("wi-gambit", "Schwarz antwortet mit d5", "Die beste Antwort. Beide stehen gut, du hast die offene f-Linie.", `${WI4}|d5: Der richtige Gegenstoß in der Mitte.|fxe5: Nimmt den Bauern und öffnet die f-Linie.|Nxe4|Nf3: Verhindert das Damenschach auf h4.|Be7|d4: Deckt e5 und nimmt Platz.|O-O|Bd3: Greift den Springer an und zielt auf h7. Danach rochierst du.`),
      L("wi-schlaegt", "Schwarz schlägt auf f4", "Der Bauer lockt, aber der Springer muss nach Hause.", `${WI4}|exf4|e5: Greift den Springer an. Er hat kein gutes Feld.|Ng8: Zurück an den Anfang.|Nf3: Entwickelt und verhindert Dh4.|d6|d4: Ein großes Zentrum.|dxe5|Qe2: Fesselt den Bauern e5 an den König.|Be7|Qxe5: Holt ihn zurück.|Nf6|Bxf4: Und den zweiten auch. Du bist besser entwickelt.`),
      L("wi-zentrum", "Der Fehler Sc6", "Schwarz deckt e5 ganz normal, und genau das geht hier schief.", `${WI4}|Nc6: Sieht natürlich aus, verliert aber viel Zeit.|fxe5: Nehmen.|Nxe5|d4: Vertreibt den Springer.|Ng6|e5: Vertreibt den nächsten.|Ng8: Alle schwarzen Figuren stehen hinten.|Nf3: Du hast ein riesiges Zentrum und bist weit voraus.`),
      L("wi-ruhig", "Ruhig gegen Sc6", "Erst der Läufer nach c4, dann in Ruhe f4.", `${WI}|Nc6|Bc4: Der Läufer zielt auf f7.|Nf6|d3: Deckt e4 und öffnet den anderen Läufer.|Bc5|f4: Jetzt ist der Vorstoß gut vorbereitet.|d6|Nf3: Alles entwickelt sich von selbst. Später kommt Sa4 und tauscht den Läufer c5.`),
    ] },
  { id: "london", name: "London-System", color: "w", icon: "b", level: "Leicht", start: "mit 1.d4",
    text: "Fast immer derselbe Aufbau, egal was Schwarz macht. Ideal, wenn du wenig auswendig lernen willst.",
    lines: [
      L("lo-haupt", "Der normale Aufbau", "Die Figuren kommen auf ihre Stammplätze: Lf4, e3, c3, Sd2, Sf3, Ld3.", `${LO5}|Nc6|Nd2: Der Springer geht nach d2, damit der c-Bauer frei bleibt.|e6|Ngf3: Behält das Feld e5 im Auge.|Bd6: Schwarz bietet den Tausch an.|Bg3: Lass ihn kommen. Schlägt er, öffnet hxg3 deinem Turm die h-Linie.|O-O|Bd3: Zielt auf h7. Der Aufbau steht, als Nächstes kommt Se5.`),
      L("lo-dame", "Schwarz spielt Db6", "Der Angriff auf b2. Du bietest einfach die Damen an.", `${LO5}|Qb6: Greift b2 an.|Qb3: Die beste Antwort: Dame gegen Dame.|c4: Schwarz weicht aus und gewinnt Platz.|Qc2: Ein gutes Feld für die Dame.|Nc6|b3: Greift die vorgerückte Kette gleich an.`),
      L("lo-fianchetto", "Gegen den Läufer auf g7", "Schwarz baut sich königsindisch auf. Deiner bleibt derselbe.", `${D4}|Nf6|Bf4: Der London-Läufer kommt zuerst heraus.|g6|e3: Stützt d4.|Bg7|Nf3: Entwickelt und kontrolliert e5.|O-O|Be2: Bescheiden und sicher.|d6|h3: Gibt dem Läufer das Fluchtfeld h2, falls Sh5 kommt.|c5|c3: Die Kette steht. Der Läufer g7 beißt auf Granit.`),
      L("lo-tausch", "Schwarz tauscht auf d4", "Die Stellung öffnet sich. Du bekommst die halboffene e-Linie.", `${LO}|c5|e3: Deckt d4.|cxd4|exd4: Mit dem e-Bauern nehmen, so wird die e-Linie frei.|Nc6|c3: Stützt d4.|Nf6|Bd3: Verhindert, dass der schwarze Läufer nach f5 kommt.|Bg4|Qb3: Greift b7 an, denn der Läufer hat den Bauern allein gelassen.`),
    ] },
  { id: "englisch", name: "Englisch", color: "w", icon: "p", level: "Mittel", start: "mit 1.c4",
    text: "Ruhig vom Flügel aus. Der Läufer auf g2 ist dein stärkstes Stück, das Zentrum kommt später.",
    lines: [
      L("en-umgekehrt", "Gegen e5 mit d5", "Ein Sizilianer mit vertauschten Farben, und du bist einen Zug voraus.", `${EN4}|d5|cxd5: Tausche den Flügelbauern gegen den Zentrumsbauern.|Nxd5|Bg2: Der Läufer drückt auf d5 und b7.|Nb6|O-O: König in Sicherheit.|Be7|d3: Macht dem anderen Läufer Platz.|O-O|a3: Bereitet b4 vor. Dein Spiel liegt am Damenflügel.`),
      L("en-laeufer", "Gegen e5 mit Lb4", "Schwarz rückt mit e4 vor. Du nimmst den Bauern in die Zange.", `${EN4}|Bb4|Bg2: Entwickeln geht vor.|O-O|O-O: König in Sicherheit.|e4|Ng5: Greift e4 gleich noch einmal an.|Bxc3|bxc3: Zurücknehmen, das stärkt auch dein Zentrum.|Re8|f3: Sprengt den Vorposten auf e4.`),
      L("en-symmetrisch", "Symmetrisch mit c5", "Schwarz macht alles nach. Du öffnest zuerst das Zentrum.", `${EN}|c5|Nc3: Kontrolliert d5.|Nc6|g3: Bereitet den Läufer auf g2 vor.|g6|Bg2: Auf die lange Diagonale.|Bg7|Nf3: Bereitet d4 vor.|Nf6|O-O: König in Sicherheit.|O-O|d4: Du durchbrichst die Symmetrie als Erster.`),
      L("en-damengambit", "Übergang ins Damengambit", "Spielt Schwarz d5, wechselst du in eine Stellung, die du schon kennst.", `${EN}|Nf6|Nc3: Kontrolliert d5 und e4.|e6|Nf3: Entwickelt und verhindert e5.|d5|d4: Jetzt ist es ein Damengambit.|Be7|Bg5: Setzt den Springer unter Druck, der d5 deckt.`),
    ] },
  { id: "katalanisch", name: "Katalanisch", color: "w", icon: "b", level: "Schwer", start: "mit 1.d4 und 2.c4",
    text: "Damengambit plus Läufer auf g2. Sehr beliebt bei Profis, weil Weiß lange Druck behält.",
    lines: [
      L("ka-offen", "Offen: Schwarz schlägt c4", "Du holst den Bauern in Ruhe zurück und drückst auf der langen Diagonale.", `${KA5}|dxc4|Qc2: Greift c4 an.|a6: Bereitet b5 vor.|Qxc4: Der Bauer ist zurück.|b5|Qc2: Ein gutes Feld. Von hier schaut die Dame auf c7.|Bb7|Bd2: Will nach a5 und dort c7 angreifen.`),
      L("ka-geschlossen", "Geschlossen mit c6", "Schwarz hält das Zentrum. Du bereitest e4 vor.", `${KA5}|Nbd7|Qc2: Deckt c4 und stützt e4.|c6|Nbd2: Noch eine Figur für e4.|b6|e4: Der geplante Durchbruch. Jetzt wird dein Läufer stark.`),
      L("ka-schach", "Schach auf b4", "Das Schach stört nicht. Der Läufer muss gleich wieder weg.", `${KA}|Bb4+|Bd2: Einfach dazwischenstellen.|Be7: Schwarz weicht dem Tausch aus.|Bg2: Weiter im Plan.|d5|Nf3: Entwickelt.|O-O|O-O: König in Sicherheit.|c6|Qc2: Deckt c4 und bereitet e4 vor.`),
    ] },
  { id: "gegen-sizilianisch", name: "Gegen Sizilianisch", color: "w", icon: "n", level: "Mittel", start: "gegen 1.e4 c5",
    text: "Die häufigste Antwort auf e4. Mit d4 öffnest du das Spiel und bist schneller entwickelt.",
    lines: [
      L("gs-najdorf", "Gegen Najdorf mit a6", "Ruhig mit Le2. Du bekommst einen gesunden Aufbau und das Feld d5.", `${GSD}|a6: Der Najdorf-Zug.|Be2: Einfach und gut, die Rochade ist frei.|e5|Nb3: Der Springer weicht aus und behält d4 im Blick.|Be7|O-O: König in Sicherheit.|O-O|Be3: Alles ist entwickelt. Dein Ziel ist das Feld d5.`),
      L("gs-drache", "Gegen den Drachen mit g6", "Der jugoslawische Angriff: lange Rochade, dann rollt der h-Bauer.", `${GSD}|g6: Der Drache.|Be3: Verstärkt d4 und bereitet Dd2 vor.|Bg7|f3: Sichert e4 und hält Schwarz von g4 fern.|O-O|Qd2: Dame und Läufer zielen auf h6.|Nc6|Bc4: Schaut auf f7. Jetzt kommen die lange Rochade und h4.`),
      L("gs-sweschnikow", "Gegen Sc6 und e5", "Schwarz schwächt das Feld d5. Genau dort landet dein Springer.", `${GS}|Nf3: Bereitet d4 vor.|Nc6|d4: Das Zentrum öffnen.|cxd4|Nxd4: Zurücknehmen.|Nf6|Nc3: Deckt e4.|e5: Vertreibt den Springer, lässt aber d5 schwach.|Ndb5: Er will nach d6.|d6|Bg5: Fesselt den Springer, der d5 bewacht.|a6|Na3: Der Umweg lohnt sich.|b5|Nd5: Der Traumplatz mitten im schwarzen Lager.`),
      L("gs-kan", "Gegen e6 und a6", "Schwarz bleibt flexibel. Mit c4 nimmst du dir viel Raum.", `${GS}|Nf3: Bereitet d4 vor.|e6|d4: Das Zentrum öffnen.|cxd4|Nxd4: Zurücknehmen.|a6|Bd3: Deckt e4 und schaut zum Königsflügel.|Nf6|O-O: König in Sicherheit.|Qc7|Qe2: Stützt e4 und bereitet e5 vor.|d6|c4: Jetzt kommt Schwarz kaum noch zu b5 oder d5.`),
    ] },
  { id: "gegen-andere", name: "Gegen e6, c6, d5 und d6", color: "w", icon: "k", level: "Leicht", start: "mit 1.e4",
    text: "Deine Antworten, wenn Schwarz auf e4 weder e5 noch c5 spielt.",
    lines: [
      L("ga-franzoesisch", "Gegen Französisch", "Mit e5 nimmst du Raum und hältst dann das Zentrum fest.", `${E4}|e6|d4: Das volle Zentrum.|d5|e5: Vorstoß! Der Läufer c8 bleibt eingesperrt.|c5|c3: Stützt d4.|Nc6|Nf3: Noch eine Deckung für d4.|Qb6|a3: Bereitet b4 vor und vertreibt damit den Druck.|Nh6|b4: Gewinnt Raum am Damenflügel.|cxd4|cxd4: Zurücknehmen.|Nf5|Bb2: Hält d4 zuverlässig.`),
      L("ga-carokann", "Gegen Caro-Kann", "Auch hier Vorstoß, dann ruhig entwickeln und rochieren.", `${E4}|c6|d4: Das volle Zentrum.|d5|e5: Nimmt Raum.|Bf5|Nf3: Entwickeln ist besser als wilde Bauernzüge.|e6|Be2: Die Rochade ist frei.|c5|Be3: Deckt d4.|cxd4|Nxd4: Greift nebenbei den Läufer f5 an.|Ne7|O-O: Bald kommt c4 und öffnet das Spiel für dich.`),
      L("ga-skandi", "Gegen Skandinavisch mit Dame", "Du entwickelst dich, während die schwarze Dame läuft.", `${E4}|d5|exd5: Einfach nehmen.|Qxd5|Nc3: Entwickelt mit Angriff auf die Dame.|Qa5|d4: Nimmt das Zentrum.|Nf6|Nf3: Weiter entwickeln.|c6|Bc4: Zielt auf f7.|Bf5|Bd2: Droht, dass der Springer c3 mit Angriff auf die Dame wegzieht.|e6|Qe2: Danach rochierst du lang und greifst an.`),
      L("ga-skandi-springer", "Gegen Skandinavisch mit Sf6", "Schwarz nimmt mit dem Springer. Du vertreibst ihn.", `${E4}|d5|exd5: Einfach nehmen.|Nf6|d4: Nicht am Bauern festhalten, lieber das Zentrum nehmen.|Nxd5|Nf3: Entwickelt.|g6|c4: Vertreibt den Springer mit Tempo.|Nb6|Nc3: Du hast viel mehr Raum.|Bg7|h3: Verhindert Lg4, das deinen Springer f3 stören würde.`),
      L("ga-pirc", "Gegen Pirc mit d6 und g6", "Schwarz überlässt dir das Zentrum. Nimm es und entwickle dich.", `${E4}|d6|d4: Wer dir das Zentrum schenkt, bekommt es besetzt.|Nf6|Nc3: Deckt e4.|g6|Nf3: Der ruhige, klassische Aufbau.|Bg7|Be2: Bereitet die Rochade vor.|O-O|O-O: Du stehst sicher und hast mehr Raum.`),
    ] },
  { id: "offene-spiele", name: "Schwarz mit e5", color: "b", icon: "p", level: "Leicht", start: "gegen 1.e4",
    text: "Die natürlichste Antwort auf e4. Gleiche Rechte im Zentrum, schnelle Entwicklung. Der beste Start für Anfänger.",
    lines: [
      L("ee-schaefer", "Schäfermatt abwehren", "Dame und Läufer zielen auf f7. So machst du daraus einen Vorteil.", `${EE}|Qh5: Greift e5 an.|Nc6: Deckt e5 und entwickelt.|Bc4: Jetzt droht Matt auf f7!|g6: Sperrt die Dame aus und greift sie an.|Qf3: Droht wieder f7.|Nf6: Der Springer stellt sich dazwischen.|Ne2|Bg7: Alles sicher. Du bist entwickelt, die weiße Dame steht herum.`),
      L("ee-italienisch", "Gegen Italienisch", "Beide entwickeln sich ruhig. Du machst dieselben guten Züge.", `${EEN}|Bc4|Bc5: Dein Läufer schaut auf f2.|c3|Nf6: Greift e4 an, bevor d4 kommt.|d3|d6: Sichert e5 und öffnet den Läufer c8.|O-O|O-O: König in Sicherheit.|Re1|a6: Gibt dem Läufer c5 das Feld a7.`),
      L("ee-evans", "Gegen das Evans-Gambit", "Weiß opfert den b-Bauern für Tempo. Nimm ihn und bleib ruhig.", `${EEN}|Bc4|Bc5: Dein Läufer schaut auf f2.|b4: Weiß lockt den Läufer weg.|Bxb4: Nehmen.|c3|Ba5: Von hier drückt der Läufer weiter auf c3.|d4|exd4: Noch ein Bauer. Weiß hat dafür nur schnelle Entwicklung.|O-O|Nge7: Entwickle dich zügig. Danach kommen d5 und die Rochade.`),
      L("ee-spanisch", "Gegen Spanisch", "Der klassische Aufbau: Läufer vertreiben, rochieren, e5 halten.", `${EEN}|Bb5|a6: Frag den Läufer, ob er tauschen will.|Ba4|Nf6: Greift e4 an.|O-O|Be7: Bereitet die Rochade vor.|Re1|b5: Jetzt musst du ihn vertreiben, denn e5 war in Gefahr.|Bb3|d6: Sichert e5 endgültig.|c3|O-O: Du stehst fest und hast keine Schwächen.`),
      L("ee-schottisch", "Gegen Schottisch mit e5", "Weiß jagt deinen Springer. Du antwortest mit Fesselungen.", `${EES}|Nxc6|bxc6: Zurücknehmen, das stärkt dein Zentrum.|e5|Qe7: Fesselt den Bauern an den König.|Qe2|Nd5: Der Springer hat jetzt ein gutes Feld.|c4|Ba6: Fesselt den Bauern c4 an die Dame. Dein Springer bleibt vorerst stehen.`),
      L("ee-vierspringer", "Schottisches Vierspringerspiel", "Ein gerader Weg zu einer ausgeglichenen Stellung.", `${EES}|Nc3|Bb4: Fesselt den Springer und droht auf e4 zu schlagen.|Nxc6|bxc6: Zurücknehmen.|Bd3|d5: Öffnet das Zentrum.|exd5|cxd5: Der Bauer steht wieder schön in der Mitte.|O-O|O-O: Alles ist gleich, deine Läufer haben freie Bahn.`),
      L("ee-koenigsgambit", "Gegen das Königsgambit", "Nimm den Bauern an und gib ihn im richtigen Moment zurück.", `${EE}|f4: Weiß opfert den f-Bauern.|exf4: Annehmen, das ist gut.|Nf3|d5: Der wichtige Gegenstoß. Er öffnet deinen Figuren den Weg.|exd5|Nf6: Entwickeln statt am Bauern kleben.|Bc4|Nxd5: Der Bauer ist zurück, und f4 bleibt gedeckt.|O-O|Be7: Gleich rochierst du und stehst sicher.`),
      L("ee-wiener", "Gegen die Wiener Partie", "Auf f4 gibt es eine richtige Antwort: d5!", `${EE}|Nc3|Nf6: Entwickelt und bereitet d5 vor.|f4|d5: Schlag im Zentrum zurück. Auf f4 zu schlagen wäre schlecht.|fxe5|Nxe4: Der Springer steht stark in der Mitte.|Nf3|Be7: Bereitet die Rochade vor.|d4|O-O: Du stehst sicher und aktiv.`),
    ] },
  { id: "sizilianisch", name: "Sizilianisch", color: "b", icon: "n", level: "Schwer", start: "gegen 1.e4",
    text: "Die schärfste Antwort auf e4. Du spielst von Anfang an auf Gewinn. Hier die berühmte Najdorf-Variante.",
    lines: [
      L("si-najdorf", "Najdorf: ruhig mit Le2", "Mit e5 vertreibst du den Springer und nimmst dir das Zentrum.", `${NA}|Be2|e5: Vertreibt den Springer.|Nb3|Be7: Bereitet die Rochade vor.|O-O|O-O: Bald kommen Le6 und Sbd7, dein Ziel ist d5.`),
      L("si-englisch", "Najdorf: Angriff mit Le3", "Beide rochieren auf verschiedene Seiten. Dann zählt jedes Tempo.", `${NA}|Be3|e5: Vertreibt den Springer.|Nb3|Be6: Kontrolliert d5.|f3|Be7: Bereitet die Rochade vor.|Qd2|O-O: Dein König steht am Königsflügel.|O-O-O|Nbd7: Von hier geht er nach b6. Danach greifst du mit b5 an.`),
      L("si-laeufer", "Najdorf: Angriff mit Lg5", "Die scharfe Hauptvariante. Sauber entwickeln, dann kommt b5.", `${NA}|Bg5|e6: Öffnet den Läufer f8. Nach Lxf6 kann die Dame zurücknehmen.|f4|Be7: Löst die Fesselung auf.|Qf3|Qc7: Schaut auf c4 und verhindert e5.|O-O-O|Nbd7: Deckt f6. Der nächste Zug ist b5.`),
      L("si-alapin", "Gegen c3, die Alapin-Variante", "Weiß will mit c3 und d4 das Zentrum. Du greifst sofort e4 an.", `${SI}|c3|Nf6: Greift e4 an. Weiß kann nicht mit Sc3 decken, dort steht der eigene Bauer.|e5|Nd5: Ein sicheres Feld in der Mitte.|d4|cxd4: Tauschen.|Nf3|Nc6: Entwickelt und greift das Zentrum an.|cxd4|d6: Greift e5 an.|Bc4|Nb6: Weicht aus und greift den Läufer an.|Bb5|dxe5: Das weiße Zentrum löst sich auf.`),
      L("si-geschlossen", "Geschlossener Sizilianer", "Weiß spielt ohne d4. Du nimmst dir die lange dunkle Diagonale.", `${SI}|Nc3|Nc6: Kontrolliert d4.|g3|g6: Der Läufer kommt nach g7.|Bg2|Bg7: Drückt auf d4 und b2.|d3|d6: Stützt das Zentrum.|f4|e6: Bereitet Sge7 vor und hält f5 auf.|Nf3|Nge7: So bleibt der Läufer g7 frei.|O-O|O-O: Dein Spiel liegt am Damenflügel mit Tb8 und b5.`),
      L("si-schach", "Gegen Lb5 mit Schach", "Weiß weicht den Hauptvarianten aus. Tausche den Läufer und steh gut.", `${SI}|Nf3|d6: Stützt das Zentrum.|Bb5+|Bd7: Am einfachsten ist dazwischenstellen.|Bxd7+|Qxd7: Mit der Dame nehmen, der Springer soll nach c6.|O-O|Nc6: Entwickelt.|c3|Nf6: Greift e4 an.|Re1|e6: Fest und ohne Schwächen. Danach Le7 und rochieren.`),
    ] },
  { id: "franzoesisch", name: "Französisch", color: "b", icon: "b", level: "Mittel", start: "gegen 1.e4",
    text: "Sehr stabil. Weiß bekommt Raum, du greifst das Zentrum immer wieder mit c5 und f6 an.",
    lines: [
      L("fr-vorstoss", "Vorstoß mit e5", "Alles zielt auf den Bauern d4.", `${FR}|e5|c5: Greift die Kette an ihrer Stütze d4 an.|c3|Nc6: Der zweite Angreifer.|Nf3|Qb6: Der dritte. Und b2 ist auch im Blick.|a3|Nh6: Der Springer will nach f5, wieder gegen d4.|b4|cxd4: Tauschen, bevor Weiß alles sichert.|cxd4|Nf5: Alle deine Figuren drücken auf d4.`),
      L("fr-klassisch", "Klassisch mit Lg5", "Die Läufer werden getauscht, dann greifst du mit c5 an.", `${FRN}|Bg5|Be7: Löst die Fesselung auf.|e5|Nfd7: Zurück, von hier stützt er c5.|Bxe7|Qxe7: Ein Tausch macht deine enge Stellung leichter.|f4|O-O: König in Sicherheit.|Nf3|c5: Der typische Angriff auf d4.`),
      L("fr-steinitz", "Weiß spielt gleich e5", "Weiß baut eine große Kette. Du öffnest die Stellung und wirst aktiv.", `${FRN}|e5|Nfd7: Zurück, um c5 zu unterstützen.|f4|c5: Greift d4 an.|Nf3|Nc6: Noch mehr Druck.|Be3|cxd4: Öffnet deinem Läufer die Diagonale.|Nxd4|Bc5: Ein aktiver Läufer, der auf d4 und zum König schaut.`),
      L("fr-tarrasch", "Tarrasch mit Sd2", "Weiß vermeidet die Fesselung. Du öffnest gleich das Zentrum und entwickelst dich frei.", `${FR}|Nd2|c5: Der Springer d2 versperrt der Dame den Weg nach d4. Das nutzt du aus.|exd5|exd5: Zurücknehmen, dein Läufer c8 ist sofort frei.|Ngf3|Nc6: Mehr Druck auf d4.|Bb5|Bd6: Entwickelt und bereitet die Rochade vor.|O-O|Ne7: Deckt c6. Du rochierst als Nächstes und stehst aktiv.`),
      L("fr-abtausch", "Abtauschvariante", "Weiß macht es sich einfach. Dein Läufer c8 ist dafür frei.", `${FR}|exd5|exd5: Zurücknehmen, dein Läufer c8 ist sofort frei.|Nf3|Nf6: Entwickelt.|Bd3|Bd6: Spiegelbild, zielt auf h2.|O-O|O-O: König in Sicherheit.|Bg5|Bg4: Du fesselst genauso zurück. Alles ist ausgeglichen.`),
    ] },
  { id: "skandinavisch", name: "Skandinavisch", color: "b", icon: "q", level: "Leicht", start: "gegen 1.e4",
    text: "Schon im ersten Zug d5. Du bestimmst, welche Stellung entsteht, und musst wenig lernen.",
    lines: [
      L("sk-haupt", "Hauptvariante mit Da5", "Ein fester Aufbau wie im Caro-Kann, mit freiem Läufer.", `${SK}|Nc3|Qa5: Hier steht die Dame sicher und schaut auf den Springer c3.|d4|Nf6: Entwickelt.|Nf3|c6: Gibt der Dame einen Rückweg und deckt d5.|Bc4|Bf5: Der Läufer kommt heraus, bevor e6 ihn einsperrt.|Bd2|e6: Fest wie eine Mauer. Zieht der Springer c3 weg, geht die Dame nach d8 oder b6.`),
      L("sk-ruhig", "Weiß greift die Dame nicht an", "Ohne Sc3 bleibt deine Dame stark in der Mitte.", `${SK}|Nf3|Nf6: Entwickelt.|d4|Bg4: Fesselt den Springer an die Dame.|Be2|Nc6: Drückt auf d4. Du kannst bald lang rochieren.`),
      L("sk-d4", "Weiß spielt sofort d4", "Mit e5 löst du das Zentrum auf und stehst bequem.", `${SK}|d4|e5: Greift d4 sofort an.|dxe5|Qxd1+: Tausche die Damen, der weiße König verliert die Rochade.|Kxd1|Nc6: Greift e5 an. Du holst den Bauern bald zurück oder bekommst starkes Spiel.`),
      L("sk-vorbei", "Weiß zieht mit e5 vorbei", "Das ist ein guter Franzose, denn dein Läufer steht schon draußen.", `e4|d5: Du greifst den Bauern e4 sofort an.|e5|Bf5: Der Läufer kommt vor die Bauernkette.|d4|e6: Stützt d5.|Nf3|c5: Angriff auf d4.|c3|Nc6: Mehr Druck auf d4, dein Läufer steht frei. So gut hat es der Franzose sonst nie.`),
    ] },
  { id: "damengambit-schwarz", name: "Abgelehntes Damengambit", color: "b", icon: "q", level: "Leicht", start: "gegen 1.d4",
    text: "Die klassische Antwort auf d4: Bauer d5 mit e6 decken, entwickeln, rochieren. Sehr zuverlässig.",
    lines: [
      L("da-haupt", "Hauptvariante mit Lg5", "Erst sicher stehen, dann kommt der Läufer über b7 ins Spiel.", `${DAN}|Bg5|Be7: Löst die Fesselung auf.|e3|O-O: König in Sicherheit.|Nf3|h6: Fragt den Läufer, was er will.|Bh4|b6: Der Läufer c8 findet auf b7 einen guten Platz.`),
      L("da-abtausch", "Abtauschvariante", "Weiß tauscht auf d5. Dein Läufer c8 bekommt freie Bahn.", `${DAN}|cxd5|exd5: Mit dem Bauern nehmen, das öffnet deinen Läufer c8.|Bg5|c6: Macht d5 bombenfest.|e3|Be7: Löst die Fesselung auf.|Bd3|Nbd7: Deckt den Springer f6.|Qc2|O-O: Als Nächstes kommt Te8 und Sf8.`),
      L("da-laeufer", "Weiß spielt Lf4", "Mit c5 befreist du dich rechtzeitig.", `${DAN}|Nf3|Be7: Bereitet die Rochade vor.|Bf4|O-O: König in Sicherheit.|e3|c5: Der Befreiungszug. Er greift d4 an.|dxc5|Bxc5: Der Läufer steht aktiv, du hast keine Probleme.`),
      L("da-katalanisch", "Gegen Katalanisch", "Weiß stellt den Läufer nach g2. Du nimmst c4 und gewinnst Zeit.", `${DA}|Nf3|Nf6: Deckt d5 noch einmal.|g3|Be7: Bereitet die Rochade vor.|Bg2|O-O: König in Sicherheit.|O-O|dxc4: Jetzt nehmen. Weiß muss die Dame bemühen, um den Bauern zurückzuholen.|Qc2|a6: Bereitet b5 vor.|Qxc4|b5: Gewinnt Zeit gegen die Dame. Dein Läufer kommt nach b7.`),
      L("da-colle", "Weiß spielt ohne c4", "Das Colle-System. Du greifst selbst mit c5 an.", `d4|d5: Du besetzt das Zentrum.|Nf3|Nf6: Entwickelt und kontrolliert e4.|e3|e6: Öffnet den Läufer f8.|Bd3|c5: Greif das Zentrum an, wenn Weiß es nicht tut.|c3|Nc6: Mehr Druck auf d4.|Nbd2|Bd6: Verhindert Se5 und bereitet selbst e5 vor.`),
    ] },
  { id: "damengambit-angenommen", name: "Angenommenes Damengambit", color: "b", icon: "p", level: "Mittel", start: "gegen 1.d4",
    text: "Du nimmst den Bauern c4 und gibst ihn wieder her. Dafür haben deine Figuren freie Bahn.",
    lines: [
      L("an-haupt", "Hauptvariante", "Mit e6, c5 und a6 greifst du das weiße Zentrum an.", `${AN}|Nf3|Nf6: Verhindert e4.|e3|e6: Öffnet den Läufer f8.|Bxc4|c5: Greift d4 an, der wichtigste Zug dieser Eröffnung.|O-O|a6: Droht b5 mit Angriff auf den Läufer.|Bb3|Nc6: Noch mehr Druck auf d4.`),
      L("an-zentrum", "Weiß spielt e4", "Weiß nimmt das ganze Zentrum. Du lockst es nach vorn.", `${AN}|e4|Nf6: Greift e4 an.|e5|Nd5: Der Springer steht stark, kein Bauer kann ihn leicht vertreiben.|Bxc4|Nb6: Weicht aus und greift den Läufer an.|Bb3|Nc6: Greift d4 an. Danach kommt Lf5.`),
      L("an-e3", "Weiß spielt sofort e3", "Dann schlägst du gleich mit e5 zurück.", `${AN}|e3|e5: Öffnet das Zentrum. Nimmt Weiß, tauschst du die Damen.|Bxc4|exd4: Tauschen.|exd4|Nf6: Entwickelt.|Nf3|Bd6: Ein aktives Feld.|O-O|O-O: Weiß hat einen einzelnen Bauern auf d4. Der ist später dein Angriffsziel.`),
    ] },
  { id: "koenigsindisch", name: "Königsindisch", color: "b", icon: "k", level: "Mittel", start: "gegen 1.d4",
    text: "Du lässt Weiß das Zentrum bauen und greifst dann den König an. Der Aufbau passt fast immer.",
    lines: [
      L("ki-klassisch", "Klassische Variante", "Weiß spielt links, du rechts. Dein Plan heißt f5.", `${KIN}|O-O|Nc6: Noch ein Angreifer auf d4. Weiß muss sich entscheiden.|d5|Ne7: Er geht zum Königsflügel. Nun kommt der Springer f6 weg und dann f5.`),
      L("ki-falle", "Weiß will den Bauern e5", "Nach dem Damentausch sieht e5 ungedeckt aus. Ist er aber nicht.", `${KIN}|dxe5|dxe5: Zurücknehmen.|Qxd8|Rxd8: Der Turm steht gleich auf der offenen Linie.|Nxe5: Weiß greift zu.|Nxe4: Der Konter! Dein Läufer g7 greift jetzt den Springer e5 an.|Nxe4|Bxe5: Die Figur ist zurück, und dein Läufer beherrscht das Brett.`),
      L("ki-saemisch", "Sämisch mit f3", "Weiß sichert e4 sehr fest. Du greifst dafür mit c5 an.", `${KIC}|f3|O-O: König in Sicherheit.|Be3|c5: Ein guter Stoß. Nimmt Weiß den Bauern, bekommst du starkes Figurenspiel.|Nge2|Nc6: Alles zielt auf d4.`),
      L("ki-fianchetto", "Weiß stellt den Läufer nach g2", "Eine ruhige Variante. Du suchst dein Spiel am Damenflügel.", `${KI}|c4|g6: Der Läufer soll nach g7.|Nf3|Bg7: Auf die lange Diagonale.|g3|O-O: König in Sicherheit.|Bg2|d6: Kontrolliert e5.|O-O|Nc6: Drückt auf d4.|Nc3|a6: Bereitet Tb8 und b5 vor.`),
      L("ki-london", "Gegen das London-System", "Dein Aufbau bleibt gleich, dann kommt c5.", `${KI}|Bf4|g6: Der gewohnte Aufbau.|e3|Bg7: Drückt auf d4.|Nf3|O-O: König in Sicherheit.|Be2|d6: Nimmt dem Springer das Feld e5.|h3|c5: Greift d4 an. Oft folgt Db6 gegen b2.`),
    ] },
  { id: "nimzoindisch", name: "Nimzoindisch", color: "b", icon: "b", level: "Mittel", start: "gegen 1.d4",
    text: "Mit Lb4 fesselst du den Springer und hältst e4 unter Kontrolle. Von fast allen Weltmeistern gespielt.",
    lines: [
      L("ni-rubinstein", "Hauptvariante mit e3", "Rochieren, dann mit d5 und c5 ins Zentrum.", `${NIB}|e3|O-O: König in Sicherheit.|Bd3|d5: Nimmt Weiß das Feld e4.|Nf3|c5: Greift d4 an.|O-O|Nc6: Noch mehr Druck.|a3|Bxc3: Jetzt tauschen.|bxc3|dxc4: Gut getimt, der Läufer d3 muss noch einmal ziehen.|Bxc4|Qc7: Schaut auf den Läufer c4 und bereitet e5 vor.`),
      L("ni-dame", "Weiß deckt mit Dc2", "Weiß vermeidet den Doppelbauern. Du entwickelst dich schneller.", `${NIB}|Qc2|O-O: Du bist schneller fertig.|a3|Bxc3+: Tauschen.|Qxc3|b6: Der Läufer kommt nach b7.|Bg5|Bb7: Kontrolliert e4 und schaut auf den Königsflügel.`),
      L("ni-saemisch", "Weiß fragt mit a3", "Weiß bekommt einen Doppelbauern. Das wird dein Angriffsziel.", `${NIB}|a3|Bxc3+: Schlagen, so entsteht der Doppelbauer.|bxc3|c5: Legt ihn fest.|e3|Nc6: Von hier kann er nach a5 und c4 angreifen.|Bd3|O-O: Danach folgen b6 und La6 gegen c4.`),
      L("ni-damenindisch", "Weiß vermeidet die Fesselung", "Nach Sf3 spielst du Damenindisch mit dem Läufer auf b7.", `${NI}|Nf3|b6: Der Läufer soll nach b7 und e4 bewachen.|g3|Bb7: Er stellt sich dem weißen Läufer auf g2 entgegen.|Bg2|Be7: Bereitet die Rochade vor.|O-O|O-O: König in Sicherheit.|Nc3|Ne4: Besetzt das Feld, um das sich alles dreht.`),
    ] },
  { id: "gruenfeld", name: "Grünfeld", color: "b", icon: "n", level: "Schwer", start: "gegen 1.d4",
    text: "Du überlässt Weiß ein riesiges Zentrum und schießt es dann zusammen. Aktiv und kämpferisch.",
    lines: [
      L("gr-abtausch", "Abtausch mit Lc4", "Alle deine Figuren zielen auf d4.", `${GRT}|Bc4|c5: Der erste Schlag gegen d4.|Ne2|Nc6: Der zweite.|Be3|O-O: König in Sicherheit. Danach kommen cxd4 und Lg4.`),
      L("gr-turm", "Abtausch mit Tb1", "Weiß weicht deinem Läufer aus. Du holst dir einen Bauern mit Schach.", `${GRT}|Nf3|c5: Der erste Schlag gegen d4.|Rb1|O-O: König in Sicherheit.|Be2|cxd4: Tauschen.|cxd4|Qa5+: Schach, und nebenbei ist a2 angegriffen.`),
      L("gr-russisch", "Russisch mit Db3", "Die Dame kommt früh heraus. Du gewinnst Zeit gegen sie.", `${GR}|Nf3|Bg7: Entwickelt.|Qb3|dxc4: Lockt die Dame weiter heraus.|Qxc4|O-O: König in Sicherheit.|e4|a6: Bereitet b5 mit Angriff auf die Dame vor.`),
      L("gr-laeufer", "Weiß spielt Lf4", "Mit c5 und Da5 greifst du sofort an.", `${GR}|Bf4|Bg7: Entwickelt.|e3|c5: Greift das Zentrum an.|dxc5|Qa5: Fesselt den Springer c3 und will den Bauern zurück.`),
    ] },
];
const all = [...ALT, ...NEU];
export const OPENINGS = ["italienisch", "schottisch", "wiener", "spanisch", "london", "damengambit", "katalanisch", "englisch", "gegen-sizilianisch", "gegen-andere", "offene-spiele", "carokann", "skandinavisch", "franzoesisch", "sizilianisch", "damengambit-schwarz", "slawisch", "damengambit-angenommen", "koenigsindisch", "nimzoindisch", "gruenfeld"].map((id) => all.find((o) => o.id === id));
