/* The First Century Genesis · Season One data (prototype v4, 12 Dec 2026)
   Source: "Films 2 to 12 Research and Ideas" (4 Dec 2026), the Film 2 production synopsis (30 Nov 2026)
   and the Film 1 bundle. Titles for Films 2 to 12 are working titles, for discussion with Victoria.
   Scripture is BSB, as quoted in the research document. Nothing here is machine translated. */

const SEASON = {
  title: { en: 'Season One', es: 'Temporada uno', hi: 'पहला सीज़न' },
  name: { en: 'Behold the Lamb', es: 'He aquí el Cordero', hi: 'देखो, परमेश्वर का मेमना' },
  line: {
    en: 'From the manger at Migdal Eder to the Passover in Jerusalem. One season, twelve films, released as each one is finished.',
    es: 'Del pesebre en Migdal Eder a la Pascua en Jerusalén. Una temporada, doce películas, que se estrenan a medida que se terminan.',
    hi: 'मिगदल एदेर की चरनी से यरूशलेम के फ़सह तक। एक सीज़न, बारह फ़िल्में, हर फ़िल्म पूरी होते ही जारी।'
  },
  verse: { text: '“Look, the Lamb of God, who takes away the sin of the world!”', ref: 'John 1:29' },
  shape: 'Film 1 is the birth. Film 2 sees the whole Passover week through the lambs. Films 3 to 12 each take one day or one place of that week, through new eyes, and cross Film 2 at moments the audience has already watched from the other side.'
};

/* status: 'now' = watch now · 'draft' = screenplay written · 'research' = in research */
const FILMS = [
  { n:1, id:'tower', status:'now', title:'The Tower of the Flock', sub:'The Nativity at Migdal Eder',
    when:'About 6–4 BC · one day, dawn to dawn', day:'The birth', era:'birth',
    tone:['#3a2a17','#0c0907'] },
  { n:2, id:'lamb', status:'draft', title:'The Passover Lamb', sub:'The hub of the week, seen through the lambs',
    when:'9th to 14th of Nisan, about 30 CE', day:'9th–14th', era:'week',
    pov:'Toviah, chief shepherd, and Azariah, keeper of the lambs and the ledger',
    story:'Thirty-four years after Film 1. The council decides one man must die for the nation, and in the same breath Caiaphas orders the yearly visit to Migdal Eder to choose the Temple’s Passover lambs. Toviah, now the chief shepherd, drives six hundred lambs to the city with Elazar, now old and blind. At the Sheep Gate they are caught in the crowd shouting Hosanna for a man on a colt, and the lambs go in behind him. For four days the priest Azariah inspects the High Priest’s lamb while the man is questioned in the Temple courts; neither has a blemish. On the 14th, as the Levites sing over the slaughter, the man is crucified. At the meal that night a boy asks why this night is different.',
    detail:'The crowd’s “Blessed is he who comes” on the 10th is the Hallel the Levites sing over every Passover lamb on the 14th, and its next line is “Bind the festal sacrifice with cords to the horns of the altar” (Psalm 118:26–27; Mishnah Pesachim 5:7).',
    pairs:[
      ['The lamb chosen on the 10th, kept to the 14th','Exodus 12:3','Tell the whole congregation of Israel that on the tenth day of this month each man must select a lamb for his family, one per household.','John 12:1, 12; 19:14','Type'],
      ['The Hallel cry over the one who comes','Psalm 118:26','Blessed is he who comes in the name of the LORD. From the house of the LORD we bless you.','John 12:13','Named in the New Testament'],
      ['Not one bone broken','Exodus 12:46','It must be eaten inside one house. You are not to take any of the meat outside the house, and you may not break any of the bones.','John 19:33, 36','Named in the New Testament']],
    people:['toviah','elazar','azariah','eliav','yoel','yonatan','caiaphas','miryam'], crosses:'Every film of the season crosses this one.',
    tone:['#4a3317','#0d0a06'] },
  { n:3, id:'fourdays', status:'research', title:'Four Days', sub:'A Pharisee who saw Lazarus walk out',
    when:'Weeks before Passover, to six days before', day:'Before', era:'week',
    pov:'Yonatan, a Pharisee of Jerusalem (working name)',
    story:'Yonatan once went down to the Jordan with the men sent to question John, and heard him say of a passer-by, “Look, the Lamb of God.” Now he is at Bethany for a mourning. He keeps back from the tomb, because a Pharisee who touches the dead cannot keep the feast. From the edge he watches the stone rolled away and a bound man walk out. He tells the Pharisees, and in the council he is the voice that cries “Four days dead!”',
    detail:'Whoever touches the dead is unclean seven days and is sprinkled on the third and the seventh (Numbers 19:11–12). Testimony that a dead man is who he was may be given only within three days (Mishnah Yevamot 16:3). “Four days” is past every doubt his law allows.',
    pairs:[
      ['The signs of the Messiah: the blind see, the dead are raised','Isaiah 35:5','Then the eyes of the blind will be opened and the ears of the deaf unstopped.','Luke 7:22; John 11:43–44','Named in the New Testament'],
      ['The rulers take counsel against His Anointed','Psalm 2:2','The kings of the earth take their stand and the rulers gather together, against the LORD and against His Anointed One.','John 11:47, 53','Named in the New Testament'],
      ['One man for the nation','Isaiah 53:8','By oppression and judgment He was taken away, and who can recount His descendants? For He was cut off from the land of the living; He was stricken for the transgression of My people.','John 11:50–52','Named in the New Testament']],
    people:['yonatan','caiaphas'], crosses:'Film 2, scene 1: the council, from Yonatan’s bench.',
    tone:['#3d3a2a','#0b0a07'] },
  { n:4, id:'colt', status:'research', title:'The Colt', sub:'The farmer whose colt was untied',
    when:'The 10th of Nisan', day:'10th', era:'week',
    pov:'A farmer of Bethphage who owns the colt, and his young daughter',
    story:'Two strangers untie his colt: “The Lord needs it and will return it shortly.” He follows his animal down the Mount of Olives into the crowd, the cloaks, the branches. The rider stops and weeps over the city. His daughter runs on into the Temple courts with the other children, crying “Hosanna to the Son of David.” At dusk the colt is returned, as promised.',
    detail:'“A colt tied there, on which no one has ever sat” (Mark 11:2). Any farmer knows an unbroken colt will bolt at cloaks under its hooves. This one walks through the noise without shying, and only its owner knows how strange that is.',
    pairs:[
      ['Your King comes, humble, on a donkey’s colt','Zechariah 9:9','See, your King comes to you, righteous and victorious, humble and riding on a donkey, on a colt, the foal of a donkey.','Matthew 21:4–5; John 12:14–15','Named in the New Testament'],
      ['Praise from the mouths of children','Psalm 8:2','From the mouths of children and infants You have ordained praise on account of Your adversaries, to silence the enemy and avenger.','Matthew 21:15–16','Named in the New Testament'],
      ['Save us now: Hosanna','Psalm 118:25','O LORD, save us, we pray. We beseech You, O LORD, cause us to prosper!','Mark 11:9–10','Gospel pattern']],
    people:['elazar'], crosses:'Film 2, scenes 6 and 7: the droves at the wall, the children in the colonnades.',
    tone:['#4a3a1c','#0d0b06'] },
  { n:5, id:'prayer', status:'research', title:'The House of Prayer', sub:'An old scribe of the Temple’s silver',
    when:'The 11th to the 13th', day:'11th–13th', era:'week',
    pov:'An old scribe, the one told “You are not far from the kingdom of God”',
    story:'His trade is the Temple’s silver: he checks the coin for the half shekel. The tables go over in front of him. Then come the days of questions in the courts, and at last his own question, the greatest commandment. He hears the answer from the Shema, and watches a widow drop two small coins into the chests.',
    detail:'Temple dues were reckoned in the silver of Tyre, coins struck with the head of the god of Tyre (Tosefta Ketubot 13:20). The man who weighs that coin all day hears “Whose image is this?” over a coin of Caesar (Mark 12:16).',
    pairs:[
      ['The Lord comes suddenly to His temple','Malachi 3:1','Behold, I will send My messenger, who will prepare the way before Me. Then the Lord whom you seek will suddenly come to His temple…','Mark 11:15–16','Named in the New Testament'],
      ['A house of prayer, made a den of robbers','Isaiah 56:7','…for My house will be called a house of prayer for all the nations.','Mark 11:17','Named in the New Testament'],
      ['The stone the builders rejected','Psalm 118:22','The stone the builders rejected has become the cornerstone.','Mark 12:10–11','Named in the New Testament']],
    people:['azariah','toviah'], crosses:'Film 2, scenes 8 and 10: Toviah among the coins; the ring of questioners.',
    tone:['#3f3520','#0c0a07'] },
  { n:6, id:'silver', status:'research', title:'Thirty Pieces of Silver', sub:'The potter whose field was bought',
    when:'The 13th to the morning of the 14th', day:'13th', era:'week',
    pov:'A potter of the Hinnom valley, near the Potsherd Gate',
    story:'His field is worn-out clay, good for nothing. He sees a man from Kerioth go up to the Temple and come back with a pouch. On the morning of the 14th the same man throws the silver into the Temple. The chief priests cannot put it back in the treasury, because it is blood money, so they buy the potter’s spent field as a burial place for foreigners.',
    detail:'The treasury that paid Migdal Eder for the lambs paid for the man, and cannot take the price back (Matthew 27:6).',
    pairs:[
      ['Thirty pieces of silver, thrown to the potter','Zechariah 11:12','So they weighed out my wages, thirty pieces of silver.','Matthew 26:15; 27:3–9','Named in the New Testament'],
      ['The friend who shared my bread','Psalm 41:9','Even my close friend whom I trusted, the one who shared my bread, has lifted up his heel against me.','John 13:18, 26','Named in the New Testament'],
      ['Let another take his position','Psalm 109:8','May his days be few; may another take his position.','Acts 1:20','Named in the New Testament']],
    people:['azariah','caiaphas'], crosses:'Film 2, scene 11: the ledger. “Judas. Son of Simon. From Kerioth.”',
    tone:['#33302a','#0a0908'] },
  { n:7, id:'cup', status:'research', title:'The Cup After Supper', sub:'The householder of the upper room',
    when:'The night beginning the 14th', day:'14th, night', era:'week',
    pov:'The householder who lends the upper room',
    story:'He has kept the feast every year of his life and lends his best room to a teacher from Galilee. From the stair he watches the basin and the towel, the morsel given to Judas, Judas leaving into the night. After supper the guest takes the cup and calls it “the new covenant in My blood.” They sing the hymn and go out to the Mount of Olives.',
    detail:'The householder knows the order of the cups: the third is the cup of blessing after the meal (Mishnah Pesachim 10:7). When the guest lifts that one and speaks of blood, he alone in the house knows which cup it is.',
    pairs:[
      ['A new covenant','Jeremiah 31:31','Behold, the days are coming, declares the LORD, when I will make a new covenant with the house of Israel and with the house of Judah.','Luke 22:20','Named in the New Testament'],
      ['The blood of the covenant','Exodus 24:8','This is the blood of the covenant that the LORD has made with you in accordance with all these words.','Mark 14:24','Type'],
      ['I will redeem you: the cup after supper','Exodus 6:6','I will redeem you with an outstretched arm and with mighty acts of judgment.','Luke 22:20; 1 Corinthians 11:25','Teacher’s reading']],
    people:['eliav','elazar'], crosses:'A possible new beat: the hymn passes the shepherds’ fire and Elazar hears it in the dark.',
    tone:['#3a2416','#0b0806'] },
  { n:8, id:'garden', status:'research', title:'The Garden', sub:'Malchus, servant of the High Priest',
    when:'The night beginning the 14th', day:'14th, night', era:'week',
    pov:'Malchus, servant of the High Priest (John 18:10)',
    story:'He walks with Azariah and the officers, torches streaming, past the shepherds’ camp. In the garden the man they want says “I am He,” and they fall back. A sword; his ear; a touch; whole again. Then they bind Him and take Him, still bound, to Annas and to Caiaphas. Malchus touches his ear all the way back to the city.',
    detail:'A cut ear was a blemish that barred a man from holy service (Leviticus 21:18). A servant of the High Priest’s house, maimed, is made whole by the man he came to bind.',
    pairs:[
      ['Strike the Shepherd, and the sheep will be scattered','Zechariah 13:7','Strike the Shepherd, and the sheep will be scattered, and I will turn My hand against the little ones.','Mark 14:27, 50','Named in the New Testament'],
      ['Numbered with the transgressors','Isaiah 53:12','…because He has poured out His life unto death, and He was numbered with the transgressors.','Luke 22:37; Mark 15:27','Named in the New Testament'],
      ['Bind the festal sacrifice with cords','Psalm 118:27','Bind the festal sacrifice with cords to the horns of the altar.','John 18:12, 24','Teacher’s reading']],
    people:['azariah','toviah'], crosses:'Film 2, scene 12: the torches, and the look between Azariah and Toviah.',
    tone:['#1d2422','#070908'] },
  { n:9, id:'courtyard', status:'research', title:'The Courtyard', sub:'The servant girl at the door',
    when:'The night of the 14th, to cockcrow', day:'14th, cockcrow', era:'week',
    pov:'The servant girl who keeps the door of the High Priest’s courtyard',
    story:'She lets a Galilean in at the gate and asks him the question he denies. The charcoal fire; the second question; the third; the rooster; the look across the courtyard. Through the open doors of the hall, in pieces, she sees the trial: the witnesses who do not agree, the silence, and the sound of linen tearing.',
    detail:'The High Priest “must not tear his garments” (Leviticus 21:10), yet judges who hear blasphemy stand and tear theirs (Mishnah Sanhedrin 7:5). The household knows both rules, and the doorkeeper hears the second win.',
    pairs:[
      ['False witnesses rise up','Psalm 27:12','…for false witnesses rise up against me, breathing out violence.','Mark 14:56–57','Gospel pattern'],
      ['Silent as a lamb before its shearers','Isaiah 53:7','He was led like a lamb to the slaughter, and as a sheep before her shearers is silent, so He did not open His mouth.','Mark 14:60–61','Named in the New Testament'],
      ['The Son of Man on the clouds of heaven','Daniel 7:13','I saw One like the Son of Man coming with the clouds of heaven.','Mark 14:62','Gospel pattern']],
    people:['caiaphas','azariah'], crosses:'Film 2, scene 12: Caiaphas tears his robe.',
    tone:['#1c1c22','#070709'] },
  { n:10, id:'barabbas', status:'research', title:'Barabbas', sub:'The prisoner who was let go',
    when:'Dawn of the 14th', day:'14th, dawn', era:'week',
    pov:'Barabbas, held with the rebels (Mark 15:7)',
    story:'In the cell he hears a crowd shouting his own name. The door opens and he is let go. He walks out past a man in a purple cloak who has been flogged, and stands in the crowd as the priests answer “We have no king but Caesar.” Pilate washes his hands. Barabbas is free, and does not know where to go.',
    detail:'On the Day of Atonement two goats were brought, lots were cast, one was slain for the LORD and one was sent away alive (Leviticus 16:8–10). Every Judean in that crowd had seen it.',
    pairs:[
      ['I offered My back to those who struck Me','Isaiah 50:6','I offered My back to those who struck Me, and My cheeks to those who tore out My beard.','Mark 14:65; John 19:1','Gospel pattern'],
      ['By His stripes we are healed','Isaiah 53:5','…the punishment that brought us peace was upon Him, and by His stripes we are healed.','John 19:1; 1 Peter 2:24','Named in the New Testament'],
      ['Hated without cause','Psalm 69:4','Those who hate me without cause outnumber the hairs of my head.','John 15:25','Named in the New Testament']],
    people:['caiaphas','azariah'], crosses:'Film 2, scene 13: the Praetorium.',
    tone:['#2c2117','#0a0806'] },
  { n:11, id:'simon', status:'research', title:'Simon of Cyrene', sub:'The man made to carry the beam',
    when:'Midday to the ninth hour of the 14th', day:'14th, midday', era:'week',
    pov:'Simon of Cyrene, father of Alexander and Rufus (Mark 15:21)',
    story:'A pilgrim from Cyrene comes in for the feast with dust on his feet and is seized to carry a beam. Going out of the gate he passes, at arm’s length, a shepherd going in with a lamb across his shoulders. At the place of the skull he sees the soldiers cast lots for a seamless tunic, and hears the cry at the ninth hour.',
    detail:'Anyone unclean through the dead could not keep the Passover and had to wait a month (Numbers 9:6–11). The man who carried the cross may be the man who cannot eat the lamb.',
    pairs:[
      ['The wood laid on the son; God will provide the lamb','Genesis 22:8','Abraham answered, “God Himself will provide the lamb for the burnt offering, my son.” And the two walked on together.','John 19:17; Mark 15:21','Type'],
      ['They pierced My hands and feet','Psalm 22:16','…a band of evil men encircles me; they have pierced my hands and feet.','John 20:25; Luke 24:39','Gospel pattern'],
      ['They cast lots for My clothing','Psalm 22:18','They divide my garments among them and cast lots for my clothing.','John 19:23–24','Named in the New Testament']],
    people:['toviah','miryam'], crosses:'Film 2, scenes 14 and 16: the beam and the lamb; Miryam’s look.',
    tone:['#2a1c14','#090605'] },
  { n:12, id:'veil', status:'research', title:'The Veil', sub:'The priest who saw it tear',
    when:'The 14th, the sixth to the ninth hour', day:'14th, ninth hour', era:'week',
    pov:'A young priest chosen by lot for the Holy Place that afternoon',
    story:'The lot falls to him. The sky darkens at noon and lamps are lit in daylight. He trims the lamps of the Holy Place with the great curtain in front of him. Outside, the Hallel rises over the slaughter. Then the ground shakes and the curtain tears from top to bottom. The season ends inside, on the torn curtain and the light falling through it onto the floor he may not cross.',
    detail:'The Mishnah records that the veil was a handbreadth thick (Shekalim 8:5). A priest who has stood before it knows no hand could tear it, and it tore from the top.',
    pairs:[
      ['The sun goes down at noon','Amos 8:9','And in that day, declares the Lord GOD, I will make the sun go down at noon, and I will darken the earth in the daytime.','Mark 15:33','Gospel pattern'],
      ['I will open your graves','Ezekiel 37:12','O My people, I will open your graves and bring you up from them.','Matthew 27:51–52','Type'],
      ['The veil that separates','Exodus 26:33','So the veil will separate the Holy Place from the Most Holy Place.','Mark 15:38; Hebrews 10:19–20','Type']],
    people:['azariah','toviah'], crosses:'Film 2, scene 15: the basin trembling in Azariah’s hands. “The veil is torn.”',
    tone:['#14141a','#050506'] }
];

/* The people who carry the season. Film 1 characters open their full profile; the rest are new in Film 2 or later. */
const PEOPLE = [
  { id:'toviah', name:'Toviah', role:'Apprentice at eleven; chief shepherd at about forty-six', films:[1,2,5,8,11,12], profile:'toviah',
    arc:'The boy who asks “Who is he for?” at the manger. Thirty-four years later he drives six hundred lambs to Jerusalem, wearing the blue marker of Migdal Eder.' },
  { id:'elazar', name:'Elazar', role:'Chief shepherd; blind at about ninety', films:[1,2,4,7], profile:'elazar',
    arc:'He taught Toviah to tell a perfect lamb from a flawed one. In the Passover week he knows by voice and touch, and kneels at the Kidron as the stream runs red.' },
  { id:'yoel', name:'Yoel', role:'A shepherd of the household', films:[1,2], profile:'yoel',
    arc:'A young man at the birth; in his sixties he holds the droves against the city wall.' },
  { id:'miryam', name:'Miryam', role:'Mary, mother of Yeshua', films:[1,2,11], profile:'miryam',
    arc:'Near her time at the tower in Film 1. At about fifty, at the cross, she looks a moment too long at a shepherd’s blue shoulder marker.' },
  { id:'azariah', name:'Azariah', role:'Priest; keeper of the lambs and the ledger', films:[2,5,6,8,9,10,12], from:2,
    arc:'The inspector whose rules fail on the man. He examines the High Priest’s lamb for four days while the man is questioned in the courts.' },
  { id:'eliav', name:'Eliav', role:'Apprentice of the fold, twelve', films:[2,7], from:2,
    arc:'His first Passover on the road, the same age Toviah was at the tower. At the meal he is the boy who asks why this night is different.' },
  { id:'yonatan', name:'Yonatan', role:'A Pharisee of Jerusalem (working name)', films:[2,3], from:3,
    arc:'Heard John say “Look, the Lamb of God” at the Jordan, and saw Lazarus walk out of the tomb. He believes, and stays silent, until the end.' },
  { id:'caiaphas', name:'Caiaphas', role:'High Priest, 18 to 36 CE', films:[2,3,6,9,10], from:2,
    arc:'He chooses the man, then the lambs. Quiet power in every film he enters.' }
];

/* Topic names, reworked (12 Dec 2026). The kinds stay the same, so every Film 1 card keeps its place. */
const TOPICS = [
  { id:'scripture', kinds:['Scripture'], name:{en:'The Scriptures',es:'Las Escrituras',hi:'पवित्र शास्त्र'}, was:'Scripture & Sources',
    d:{en:'Every verse behind the scene, in full.',es:'Cada versículo detrás de la escena, completo.',hi:'हर दृश्य के पीछे का हर पद, पूरा।'} },
  { id:'witness', kinds:['Source'], name:{en:'Ancient Witnesses',es:'Testigos antiguos',hi:'प्राचीन गवाह'}, was:'Scripture & Sources',
    d:{en:'What the Mishnah, the Targum and the historians recorded.',es:'Lo que registraron la Mishná, el Targum y los historiadores.',hi:'मिश्नाह, तारगुम और इतिहासकारों ने क्या लिखा।'} },
  { id:'people', kinds:['Person'], name:{en:'The People',es:'Las personas',hi:'लोग'}, was:'People',
    d:{en:'Who you are seeing, and who they become.',es:'A quién ves, y en quién se convierten.',hi:'आप किसे देख रहे हैं, और वे आगे क्या बनते हैं।'} },
  { id:'land', kinds:['Place','Geography'], name:{en:'The Land',es:'La tierra',hi:'भूमि'}, was:'Places & Land',
    d:{en:'Where it happens: the roads, the hills, the tower.',es:'Dónde sucede: los caminos, las colinas, la torre.',hi:'यह कहाँ होता है: रास्ते, पहाड़ियाँ, मीनार।'} },
  { id:'life', kinds:['Dress','Object','Custom','Nature'], name:{en:'How They Lived',es:'Cómo vivían',hi:'वे कैसे जीते थे'}, was:'Daily Life',
    d:{en:'Clothing, tools, customs and the flock.',es:'Ropa, herramientas, costumbres y el rebaño.',hi:'वस्त्र, औज़ार, रीति-रिवाज़ और झुंड।'} },
  { id:'words', kinds:['Word'], name:{en:'In the Hebrew',es:'En hebreo',hi:'इब्रानी में'}, was:'Hebrew Words',
    d:{en:'The words they spoke, and what they carry.',es:'Las palabras que decían y lo que significan.',hi:'वे जो शब्द बोलते थे, और उनका अर्थ।'} },
  { id:'history', kinds:['Timeline'], name:{en:'In Its Time',es:'En su tiempo',hi:'अपने समय में'}, was:'History',
    d:{en:'Where this moment sits in history.',es:'El lugar de este momento en la historia.',hi:'इतिहास में इस क्षण का स्थान।'} }
];
/* Replace the old six with the reworked topics, in place, so the existing card browser uses them */
CATS.length = 0; TOPICS.forEach(t => CATS.push({ id:t.id, kinds:t.kinds, name:t.name, d:t.d }));

/* New interface words (English, Spanish, Hindi). Anything missing falls back to English. */
const SU = {
  en:{ nowShowing:'Now showing', draft:'Screenplay, first draft', research:'In research', film:'Film', of:'of', playFilm:'Play film', resume:'Resume', explore:'Explore the film',
       seasonTab:'Season', peopleH:'The people of the story', peopleSub:'They return across the season. Some you meet at the tower; some arrive in Jerusalem.',
       aboutH:'About this film', where:'Where', when:'When', span:'Span', scenesN:'Scenes', langsN:'Languages', scenesH:'Ten scenes', topicsH:'Pause any moment. See what is behind it.',
       topicsSub:'Every card in the film sits under one of these topics.', cards:'cards', foretold:'Foretold and Fulfilled', foretoldSub:'Three prophecies and their fulfilment in every film.',
       inFilms:'In films', arrives:'First seen in Film', storyH:'The story', detailH:'The detail only they would see', pairsH:'Foretold and fulfilled', povH:'Through whose eyes', crossH:'Where it meets Film 2',
       peopleIn:'People in this film', working:'Working title · for discussion', seasonLine:'The week, film by film', togetherH:'Watch it together', togetherP:'A guide for small groups: watch a scene, pause, read the verses, talk.',
       openGuide:'Open the guide', gate:'When Faith in Jesus becomes<br>the <em>Faith of Yeshua</em>', toBirth:'The birth', toWeek:'Thirty-four years later', notYet:'This film is being written. Its cards will be added as it is made.', viewProfile:'Open profile', soonP:'Coming to the season' },
  es:{ nowShowing:'En cartelera', draft:'Guion, primer borrador', research:'En investigación', film:'Película', of:'de', playFilm:'Ver película', resume:'Continuar', explore:'Explorar la película',
       seasonTab:'Temporada', peopleH:'Las personas de la historia', aboutH:'Sobre esta película', where:'Dónde', when:'Cuándo', span:'Duración', scenesN:'Escenas', langsN:'Idiomas', scenesH:'Diez escenas',
       topicsH:'Pausa en cualquier momento. Mira lo que hay detrás.', cards:'tarjetas', foretold:'Anunciado y cumplido', inFilms:'En películas', storyH:'La historia', pairsH:'Anunciado y cumplido', povH:'A través de qué ojos',
       togetherH:'Verla juntos', openGuide:'Abrir la guía', toBirth:'El nacimiento', toWeek:'Treinta y cuatro años después' },
  hi:{ nowShowing:'अभी देखें', draft:'पटकथा, पहला मसौदा', research:'शोध में', film:'फ़िल्म', of:'में से', playFilm:'फ़िल्म चलाएँ', resume:'जारी रखें', explore:'फ़िल्म को जानें',
       seasonTab:'सीज़न', peopleH:'कहानी के लोग', aboutH:'इस फ़िल्म के बारे में', where:'कहाँ', when:'कब', span:'अवधि', scenesN:'दृश्य', langsN:'भाषाएँ', scenesH:'दस दृश्य',
       topicsH:'कभी भी रोकें। देखें इसके पीछे क्या है।', cards:'कार्ड', foretold:'भविष्यवाणी और पूर्ति', inFilms:'फ़िल्मों में', storyH:'कहानी', pairsH:'भविष्यवाणी और पूर्ति',
       togetherH:'साथ मिलकर देखें', openGuide:'गाइड खोलें', toBirth:'जन्म', toWeek:'चौंतीस साल बाद' }
};
