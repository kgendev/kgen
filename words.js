// Common word lists used for word-based passwords / passphrases.
// Kept in a separate file so the lists are easy to review or replace.

const COMMON_WORDS = [
  'about','act','actually','add','after','again','against','age','ago','air',
  'all','also','always','among','and','animal','another','answer','appear',
  'are','area','ask','back','ball','base','beauty','because','become','bed',
  'been','before','began','begin','behind','best','better','between','big',
  'bird','black','blue','boat','body','book','both','bottom','box','boy',
  'bring','brought','build','built','busy','but','call','came','can','car',
  'care','carefully','carry','centre','certain','change','check','child',
  'children','city','class','clear','close','cold','colour','come','common',
  'community','complete','contain','could','country','course','create',
  'cried','cross','cry','cut','dark','day','decide','decided','deep',
  'develop','did','different','does','dog','door','down','draw','dream',
  'drive','dry','during','each','early','earth','east','easy','eat','effort',
  'enough','every','example','experience','explain','eye','face','fact',
  'false','family','far','farm','fast','father','feel','feet','few','field',
  'find','fire','first','fish','five','fly','follow','food','form','found',
  'four','friend','from','front','full','game','gave','get','girl','give',
  'gold','good','got','government','great','green','ground','group','grow',
  'guy','had','half','hand','happen','happened','hard','has','have','hear',
  'heat','heavy','help','her','here','high','his','hold','home','horse',
  'hot','hour','house','hundred','idea','important','inch','include','into',
  'island','just','keep','kind','king','knew','know','known','land','language',
  'large','last','late','later','laugh','lead','learn','leave','left','less',
  'let','letter','life','light','like','line','list','listen','little','live',
  'long','look','love','low','machine','made','make','man','many','map',
  'mark','may','mean','measure','men','might','mile','million','mind',
  'minute','miss','money','month','moon','more','morning','most','mother',
  'mountain','move','much','music','must','name','nation','near','need',
  'never','new','next','night','north','note','notice','noun','now','number',
  'object','off','office','often','oil','old','once','one','only','open',
  'order','other','our','out','over','page','pair','part','pass','passed',
  'people','perhaps','person','picture','place','plan','plane','plant',
  'play','point','power','probably','problem','product','provide','pull',
  'put','question','quick','rain','ran','reach','read','ready','real',
  'receive','record','red','relationship','remember','right','river','road',
  'rock','room','round','rule','run','said','same','saw','say','school',
  'science','sea','season','second','see','seem','self','sentence','serve',
  'set','several','shape','she','ship','short','should','show','shown',
  'side','simple','since','sing','sit','six','size','sleep','slow','small',
  'snow','some','something','song','soon','sound','south','space','special',
  'spell','spring','stand','star','start','stay','step','stood','stop',
  'story','street','strong','study','such','summer','sun','system','table',
  'take','talk','teach','tell','ten','test','than','that','the','their',
  'them','then','there','these','they','thing','think','this','those',
  'though','thought','thousand','three','through','time','together','told',
  'too','took','top','toward','town','travel','tree','try','true','turn',
  'two','under','understand','until','upon','use','usual','very','voice',
  'vowel','wait','walk','want','war','warm','was','watch','water','wave',
  'way','week','weight','were','west','what','wheel','where','which','white',
  'who','why','will','wind','winter','with','without','woman','wonder','wood',
  'word','words','work','world','would','write','wrong','year','yes','you',
  'young'
];
// ── Story Passphrase Word Lists ──────────────────────────────────
// Used for generating vivid, memorable scene-based passphrases.
// Structure: [adjective] [noun] [verb] [adjective] [noun] (+ extensions)

const STORY_ADJECTIVES = [
  // size
  "tiny","small","little","giant","huge","tall","short","wide","narrow","deep","flat","round","thick","thin",
  // temperature / texture
  "hot","cold","warm","cool","frozen","wet","dry","sharp","smooth","rough","soft","hard","sticky","slippery",
  // color
  "red","blue","green","yellow","orange","purple","pink","brown","black","white","golden","silver","copper",
  // light
  "bright","dark","glowing","shiny","dull","invisible","transparent","shadowy",
  // speed / energy
  "fast","slow","lazy","busy","quiet","loud","silent","dancing","flying","spinning","jumping","sleeping",
  // emotion / state
  "angry","happy","sad","brave","scared","hungry","sleepy","grumpy","gentle","wild","calm","shy","proud",
  // material
  "wooden","stone","glass","paper","plastic","rubber","metal","iron","crystal","clay","silky","woolly",
  // condition
  "broken","bent","twisted","hollow","heavy","light","empty","full","old","new","ancient","rusty","clean","dirty",
  // magic / special
  "magic","electric","frozen","burning","melting","glowing","invisible","flying","laughing","crying","blind","lost","famous","secret","haunted"
];

const STORY_NOUNS = [
  // animals - common
  "cat","dog","fish","bird","frog","bear","wolf","fox","owl","crow","bat","rat","pig","cow","hen",
  "snake","deer","duck","goat","lion","tiger","horse","mouse","rabbit","turtle","parrot","penguin","monkey",
  // animals - fun/fantasy
  "elephant","dragon","unicorn","ghost","giant","dwarf","wizard","witch","robot","pirate","knight","queen","captain",
  // nature
  "cloud","river","mountain","forest","island","desert","ocean","volcano","glacier","cave","lake","valley","cliff","beach","swamp",
  "moon","star","comet","planet","sun","storm","wave","stone","sand","mud","snow","ice","leaf","seed","root",
  // objects - everyday
  "clock","mirror","bucket","ladder","bottle","basket","candle","blanket","pillow","chair","table","door","window","wheel","bell",
  // objects - fun
  "umbrella","balloon","lantern","banner","crown","sword","shield","bow","arrow","drum","flute","coin","map","key","lock",
  // food
  "apple","bread","cake","soup","egg","cheese","honey","pepper","lemon","carrot","potato","mushroom","cookie","candy","banana",
  // places
  "castle","tower","bridge","tunnel","market","garden","temple","library","harbor","village","school","farm","road","path","gate",
  // sky / space
  "rocket","comet","meteor","satellite","telescope","cloud","rainbow","thunder","lightning","fog"
];

const STORY_VERBS = [
  // past tense - action
  "chased","caught","dropped","grabbed","threw","kicked","pushed","pulled","lifted","carried","climbed","jumped","fell","ran","flew",
  "swam","dug","built","broke","fixed","cut","tied","opened","closed","locked","unlocked","packed","unpacked","folded","washed",
  // past tense - interaction
  "kissed","hugged","punched","tickled","followed","escaped","rescued","defeated","protected","helped","stopped","started","left","found","lost",
  "met","joined","avoided","ignored","greeted","called","warned","tricked","surprised","scared","woke","fed","taught","trained","hired",
  // past tense - creation / change
  "painted","drew","wrote","built","carved","cooked","baked","mixed","melted","burned","froze","broke","repaired","decorated","invented",
  "collected","gathered","scattered","planted","grew","filled","emptied","cleaned","destroyed","discovered","revealed","borrowed","stole","sold","bought",
  // past tense - magic / story
  "summoned","disguised","transformed","enchanted","vanished","appeared","exploded","created","swallowed","forgot","remembered","dreamed","imagined"
];
