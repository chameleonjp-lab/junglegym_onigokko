(() => {
  'use strict';

  const LANGUAGES = {
    ja: '日本語', en: 'English', es: 'Español', 'pt-BR': 'Português (Brasil)',
    'zh-Hans': '简体中文', fr: 'Français', de: 'Deutsch', ko: '한국어',
    ru: 'Русский', it: 'Italiano', 'zh-Hant': '繁體中文', id: 'Bahasa Indonesia',
    tr: 'Türkçe', vi: 'Tiếng Việt', th: 'ไทย'
  };

  const GROUPS = [
    'title name difficulty normal hard oni_hard oniLimits start help settings share ranking',
    'goal leftStick moveHelp rightStick lookHelp tagRules tagHelp modeHelp pointsRules pointsHelp desktop home',
    'move look up down reach touch map self oni others fullscreen sound pause runner youOni immunity outsideWarning ground level crawl height closest oniDistance',
    'runMessage back immune becameOni nowOni nowOniBlocked freeAgain',
    'resume restart sensitivity music effects close result rankTitle score record escapeTime oniTime outsideTime replay win timeout limit legacy time times tags caught blockedMark immuneMark sharePrompt falls fallLimit'
  ];

  const DATA = {
    ja: [
      'ジャングルジム鬼ごっこ|名前（任意）|難易度|ふつう|むずかしい|鬼むず|鬼5回・落下4回で終了|ゲーム開始|ゲーム説明|設定|Xでシェア|ランキング',
      '2分たったときに逃げる側なら勝ちです。|左スティック|前後左右へ移動。ジムの中では自動でバーの下をくぐります。|右スティック|上下で登り降り、左右で向きを変えます。|鬼になったら|赤い鬼に捕まると交代します。近くの相手に「タッチ！」で鬼を渡せます。タッチした側は最大5秒間、灰色になって守られます。|ふつうは矢印で鬼の方角がわかります。むずかしいは矢印なし。鬼むずは相手が5人で、3Dマップも使えます。自分を捕まえた相手へのタッチ返しは禁止。鬼になった5回目か、ジムの外の地面に落ちた4回目で即終了です。|スコアと称号|逃げると+2pt/秒、鬼は−1pt/秒。タッチ成功で+3pt。開始3秒後から、ジムの外の地面に出ると−2pt、逃げる側は外にいる間も−1pt/秒です。最低1pt、逃げ切りは+30/+45/+60pt。称号は10ptから上がり、最高は260ptです。|マウス・WASDで移動 ／ 矢印キーで登り降り・視点 ／ 左クリック・Enterでタッチ|ホームに戻る',
      '移動|登り降り・視点|登る|降りる|手を伸ばす|タッチ！|3Dマップ|自分|鬼|ほかの子|全画面表示|サウンド切替|一時停止|逃げ側|あなたが鬼！|無敵 {n}秒|ジムの外で減点中|地上|{n}段目|ハイハイ潜り（{place}）|高さ {place}|狙える子まで {m}m|鬼（{name}）まで {m}m',
      '逃げろ！ジムを登ろう！|{name}へのタッチ返しは禁止！|{name}は無敵中！|{name}が鬼になった！|鬼になった！近づいてタッチ！|鬼になった！{name}へのタッチ返しは禁止！|逃げ側に戻った！',
      'つづける|最初からやり直す|視点の感度|音楽の音量|効果音の音量|とじる|結果|獲得した称号|スコア|ハイスコア|逃げた時間|鬼の時間|ジム外の地上|もういちど遊ぶ|{mode} 逃げ切り勝利！ (+{bonus}pt)|鬼のままタイムアップ|{n}回鬼で即終了|旧配点の記録 {n}pt|{n}秒|{n}回|タッチ成功|鬼になった回数|返し不可|無敵|ジャングルジム鬼ごっこで遊ぼう！|外の地面への落下回数|外の地面に{n}回落ちて即終了'
    ],
    en: [
      'Jungle Gym Tag|Name (optional)|Difficulty|Normal|Hard|Extreme|Ends after 5 tags received or 4 falls|Start game|How to play|Settings|Share on X|Rankings',
      'Win by being a runner when the two minutes are up.|Left stick|Move in any direction. You automatically duck under the bars inside the jungle gym.|Right stick|Move it up or down to climb, and left or right to turn.|When you’re it|The red player is it. If tagged, get close to another player and press Tag! The previous tagger turns gray and is protected for up to 5 seconds.|Normal shows an arrow toward the tagger. Hard hides it. Extreme has five opponents, a 3D map and no tagbacks. The round ends as soon as you become it five times or fall to the ground outside the gym four times.|Score and titles|Running: +2 pt/s. Being it: −1 pt/s. A tag: +3 pt. After 3 seconds, stepping out onto the ground costs 2 pt plus 1 pt/s while running. Minimum: 1 pt. Win bonus: +30/+45/+60 pt. Titles start at 10 pt and top out at 260 pt.|Mouse or WASD to move · Arrow keys to climb and turn · Click or Enter to tag|Back to home',
      'Move|Climb / turn|Climb|Descend|Reach out|Tag!|3D map|You|Tagger|Others|Fullscreen|Toggle sound|Pause|Runner|You’re it!|Protected for {n}s|Outside the gym: losing points|Ground|Level {n}|Crawling ({place})|Height: {place}|Nearest runner: {m} m|Tagger ({name}): {m} m',
      'Run! Climb the jungle gym!|You can’t tag {name} back!|{name} is protected!|{name} is it!|You’re it! Get close and tag someone!|You’re it! You can’t tag {name} back!|You’re a runner again!',
      'Resume|Restart|Turn sensitivity|Music volume|Effects volume|Close|Result|Title earned|Score|High score|Time as runner|Time as tagger|Outside on the ground|Play again|{mode} cleared! (+{bonus} pt)|Time ran out while you were it|Game over: you were tagged {n} times|Old scoring record: {n} pt|{n}s|{n}×|Tags made|Times tagged|No tagback|Protected|Come play Jungle Gym Tag!|Falls onto outside ground|Game over after {n} falls outside the gym'
    ],
    es: [
      'Pilla-pilla en el parque|Nombre (opcional)|Dificultad|Normal|Difícil|Extremo|Fin tras 5 toques recibidos o 4 caídas|Empezar|Cómo jugar|Ajustes|Compartir en X|Clasificación',
      'Ganas si al cabo de dos minutos sigues huyendo.|Joystick izquierdo|Muévete en cualquier dirección. Dentro de la estructura te agachas automáticamente bajo las barras.|Joystick derecho|Arriba y abajo para trepar o bajar. A los lados para girar.|Cuando te toca pillar|El jugador rojo persigue. Si te pilla, acércate a otro jugador y toca el botón. Quien te pilló se pone gris y queda protegido hasta 5 segundos.|En Normal una flecha indica quién pilla. En Difícil desaparece. En Extremo hay cinco rivales y un mapa 3D. No puedes devolver el toque. La partida termina al ser pillado cinco veces o caer al suelo fuera de la estructura cuatro veces.|Puntos y títulos|Huir: +2 pt/s. Perseguir: −1 pt/s. Pillar: +3 pt. Después de 3 s, salir al suelo cuesta 2 pt y 1 pt/s mientras huyes. Mínimo: 1 pt. Bonificación: +30/+45/+60 pt. Los títulos van de 10 a 260 pt.|Ratón o WASD para moverte · Flechas para trepar y girar · Clic o Intro para pillar|Volver al inicio',
      'Moverse|Trepar / girar|Subir|Bajar|Estirar la mano|¡Pilla!|Mapa 3D|Tú|Persigue|Otros|Pantalla completa|Activar o silenciar sonido|Pausa|Huyes|¡Te toca pillar!|Protección: {n}s|Fuera de la estructura: pierdes puntos|Suelo|Nivel {n}|Agachado ({place})|Altura: {place}|Rival más cercano: {m} m|Persigue ({name}): {m} m',
      '¡Huye! ¡Trepa a la estructura!|¡No puedes pillar a {name} de vuelta!|¡{name} tiene protección!|¡{name} persigue!|¡Te toca pillar! ¡Acércate y toca!|¡Te toca pillar! ¡No puedes devolverle el toque a {name}!|¡Vuelves a huir!',
      'Continuar|Reiniciar|Sensibilidad de giro|Volumen de música|Volumen de efectos|Cerrar|Resultado|Título conseguido|Puntuación|Récord|Tiempo huyendo|Tiempo persiguiendo|En el suelo fuera|Volver a jugar|¡Victoria en {mode}! (+{bonus} pt)|Se acabó el tiempo mientras perseguías|Fin tras {n} toques recibidos|Récord anterior: {n} pt|{n}s|{n}×|Rivales pillados|Veces que te pillaron|No devolver|Protegido|¡Ven a jugar a Pilla-pilla en el parque!|Caídas al suelo fuera|Fin tras {n} caídas fuera de la estructura'
    ],
    'pt-BR': [
      'Pega-pega no trepa-trepa|Nome (opcional)|Dificuldade|Normal|Difícil|Extremo|Fim após 5 pegadas recebidas ou 4 quedas|Jogar|Como jogar|Configurações|Compartilhar no X|Classificação',
      'Você ganha se estiver fugindo ao fim dos dois minutos.|Controle esquerdo|Mova-se em qualquer direção. No trepa-trepa, você se abaixa sob as barras automaticamente.|Controle direito|Use cima e baixo para subir e descer e os lados para virar.|Quando você for o pegador|O jogador vermelho é o pegador. Se for pego, aproxime-se de alguém e toque no botão. Quem pegou você fica cinza e protegido por até 5 segundos.|No Normal, a seta aponta para o pegador. No Difícil, ela some. No Extremo, há cinco adversários e um mapa 3D. Não pode devolver o toque. A partida acaba ao ser pego cinco vezes ou cair no chão fora do trepa-trepa quatro vezes.|Pontos e títulos|Fugir: +2 pt/s. Ser o pegador: −1 pt/s. Pegar: +3 pt. Após 3 s, sair para o chão custa 2 pt e 1 pt/s durante a fuga. Mínimo: 1 pt. Bônus: +30/+45/+60 pt. Os títulos vão de 10 a 260 pt.|Mouse ou WASD para andar · Setas para subir e virar · Clique ou Enter para pegar|Voltar ao início',
      'Mover|Subir / virar|Subir|Descer|Estender a mão|Pegar!|Mapa 3D|Você|Pegador|Outros|Tela cheia|Alternar som|Pausa|Fugitivo|Você é o pegador!|Protegido por {n}s|Fora do trepa-trepa: perdendo pontos|Chão|Nível {n}|Agachado ({place})|Altura: {place}|Fugitivo mais próximo: {m} m|Pegador ({name}): {m} m',
      'Corra! Suba no trepa-trepa!|Você não pode pegar {name} de volta!|{name} está protegido!|{name} é o pegador!|Você é o pegador! Chegue perto e toque!|Você é o pegador! Não pode pegar {name} de volta!|Você voltou a fugir!',
      'Continuar|Recomeçar|Sensibilidade de giro|Volume da música|Volume dos efeitos|Fechar|Resultado|Título conquistado|Pontuação|Recorde|Tempo fugindo|Tempo como pegador|No chão fora|Jogar novamente|Vitória no modo {mode}! (+{bonus} pt)|O tempo acabou enquanto você era o pegador|Fim após ser pego {n} vezes|Recorde anterior: {n} pt|{n}s|{n}×|Pegadas|Vezes em que foi pego|Sem devolver|Protegido|Venha jogar Pega-pega no trepa-trepa!|Quedas no chão fora|Fim após {n} quedas fora do trepa-trepa'
    ],
    'zh-Hans': [
      '攀爬架捉人|名字（选填）|难度|普通|困难|极难|当鬼5次或摔出去4次即结束|开始游戏|玩法说明|设置|分享到 X|排行榜',
      '两分钟结束时仍是逃跑的一方即可获胜。|左摇杆|向各个方向移动。在攀爬架里会自动低身穿过横杆。|右摇杆|上下攀爬，左右转动视角。|当鬼后怎么做|红色玩家是鬼。被抓后，靠近其他玩家并点「抓人！」即可交接。刚抓人的玩家会变灰，最多受保护5秒。|普通模式的箭头会指出鬼的方向，困难模式没有箭头。极难模式有五名对手和3D地图，不能反抓刚抓你的人。第5次当鬼或第4次摔到攀爬架外的地面时，游戏立即结束。|分数与称号|逃跑每秒+2分，当鬼每秒−1分，抓到人+3分。开局3秒后，走出攀爬架到地面扣2分，逃跑方在外面每秒再扣1分。最低1分，获胜奖励+30/+45/+60分。称号从10分升级，最高260分。|鼠标或WASD移动 · 方向键攀爬和转向 · 点击或Enter抓人|返回首页',
      '移动|攀爬 / 转向|上爬|下爬|伸手|抓人！|3D地图|自己|鬼|其他人|全屏|声音开关|暂停|逃跑方|你是鬼！|保护 {n}秒|离开攀爬架，扣分中|地面|第{n}层|低身移动（{place}）|高度：{place}|最近的可抓玩家：{m}米|鬼（{name}）：{m}米',
      '快跑！爬上攀爬架！|不能反抓{name}！|{name}在保护中！|{name}成了鬼！|你是鬼！快靠近对手抓人！|你是鬼！不能反抓{name}！|回到逃跑方了！',
      '继续|重新开始|视角灵敏度|音乐音量|音效音量|关闭|结果|获得的称号|分数|最高分|逃跑时间|当鬼时间|架外地面|再玩一次|{mode}获胜！ (+{bonus}分)|时间到时仍是鬼|第{n}次当鬼立即结束|旧计分纪录 {n}分|{n}秒|{n}次|成功抓人|当鬼次数|不能反抓|受保护|一起来玩攀爬架捉人！|摔到架外地面的次数|第{n}次摔到架外地面，游戏立即结束'
    ],
    fr: [
      'Chat perché au portique|Nom (facultatif)|Difficulté|Normal|Difficile|Extrême|Fin après 5 touches reçues ou 4 chutes|Jouer|Comment jouer|Réglages|Partager sur X|Classement',
      'Tu gagnes si tu es encore en fuite après deux minutes.|Joystick gauche|Déplace-toi dans toutes les directions. Tu te baisses automatiquement pour passer sous les barres.|Joystick droit|Monte ou descends avec le haut et le bas, tourne avec la gauche et la droite.|Quand tu es le chat|Le joueur rouge est le chat. S’il te touche, approche-toi d’un autre joueur et appuie sur Toucher ! Le joueur qui vient de toucher devient gris et est protégé jusqu’à 5 secondes.|En Normal, une flèche indique le chat. En Difficile, elle disparaît. En Extrême, tu affrontes cinq adversaires et tu disposes d’une carte 3D. La retouche est interdite. La partie s’arrête à la cinquième touche reçue ou à la quatrième chute au sol hors du portique.|Points et titres|Fuite : +2 pt/s. Chat : −1 pt/s. Toucher : +3 pt. Après 3 s, sortir au sol coûte 2 pt, puis 1 pt/s en fuite. Minimum : 1 pt. Bonus : +30/+45/+60 pt. Les titres vont de 10 à 260 pt.|Souris ou WASD pour bouger · Flèches pour grimper et tourner · Clic ou Entrée pour toucher|Retour à l’accueil',
      'Déplacement|Grimper / tourner|Monter|Descendre|Tendre la main|Toucher !|Carte 3D|Toi|Chat|Autres|Plein écran|Activer ou couper le son|Pause|En fuite|Tu es le chat !|Protégé {n} s|Hors du portique : perte de points|Sol|Niveau {n}|Accroupi ({place})|Hauteur : {place}|Adversaire proche : {m} m|Chat ({name}) : {m} m',
      'Cours ! Grimpe au portique !|Tu ne peux pas retoucher {name} !|{name} est protégé !|{name} est le chat !|Tu es le chat ! Approche-toi pour toucher !|Tu es le chat ! Tu ne peux pas retoucher {name} !|Tu peux de nouveau fuir !',
      'Reprendre|Recommencer|Sensibilité de rotation|Volume de la musique|Volume des effets|Fermer|Résultat|Titre obtenu|Score|Record|Temps en fuite|Temps en chat|Au sol hors du portique|Rejouer|Victoire en {mode} ! (+{bonus} pt)|Temps écoulé en étant le chat|Fin après {n} touches reçues|Ancien record : {n} pt|{n} s|{n}×|Touches réussies|Touches reçues|Pas de retouche|Protégé|Viens jouer à Chat perché au portique !|Chutes au sol hors du portique|Fin après {n} chutes hors du portique'
    ],
    de: [
      'Klettergerüst-Fangen|Name (optional)|Schwierigkeit|Normal|Schwer|Extrem|Ende nach 5 Fängen oder 4 Stürzen|Spielen|Spielanleitung|Einstellungen|Auf X teilen|Rangliste',
      'Du gewinnst, wenn du nach zwei Minuten noch auf der Flucht bist.|Linker Stick|Bewege dich in alle Richtungen. Im Klettergerüst duckst du dich automatisch unter den Stangen.|Rechter Stick|Nach oben und unten zum Klettern, nach links und rechts zum Drehen.|Wenn du Fänger bist|Der rote Spieler fängt. Wenn er dich erwischt, geh zu einem anderen Spieler und drücke Fangen! Wer gerade gefangen hat, wird grau und ist bis zu 5 Sekunden geschützt.|Auf Normal zeigt ein Pfeil zum Fänger. Auf Schwer fehlt er. Auf Extrem gibt es fünf Gegner und eine 3D-Karte. Zurückfangen ist verboten. Die Runde endet, wenn du zum fünften Mal Fänger wirst oder zum vierten Mal außerhalb des Gerüsts auf den Boden fällst.|Punkte und Titel|Flucht: +2 Pkt./s. Fänger: −1 Pkt./s. Fang: +3 Pkt. Nach 3 s kostet der Schritt auf den Boden außerhalb 2 Pkt. sowie während der Flucht 1 Pkt./s. Minimum: 1 Pkt. Siegbonus: +30/+45/+60 Pkt. Titel gibt es von 10 bis 260 Pkt.|Maus/WASD zum Bewegen · Pfeiltasten zum Klettern und Drehen · Klick/Enter zum Fangen|Zur Startseite',
      'Bewegen|Klettern / drehen|Hoch|Runter|Arm ausstrecken|Fangen!|3D-Karte|Du|Fänger|Andere|Vollbild|Ton umschalten|Pause|Auf der Flucht|Du bist Fänger!|{n} s geschützt|Außerhalb: Punktabzug|Boden|Ebene {n}|Geduckt ({place})|Höhe: {place}|Nächster Läufer: {m} m|Fänger ({name}): {m} m',
      'Lauf! Klettere auf das Gerüst!|Du darfst {name} nicht zurückfangen!|{name} ist geschützt!|{name} ist Fänger!|Du bist Fänger! Geh näher ran und fange jemanden!|Du bist Fänger! {name} darfst du nicht zurückfangen!|Du bist wieder auf der Flucht!',
      'Fortsetzen|Neu starten|Drehempfindlichkeit|Musiklautstärke|Effektlautstärke|Schließen|Ergebnis|Erreichter Titel|Punkte|Bestwert|Zeit auf der Flucht|Zeit als Fänger|Draußen am Boden|Nochmal spielen|{mode} gewonnen! (+{bonus} Pkt.)|Zeit als Fänger abgelaufen|Vorbei nach {n} Mal als Fänger|Alter Bestwert: {n} Pkt.|{n} s|{n}×|Gefangene Mitspieler|Selbst gefangen worden|Kein Rückfang|Geschützt|Spiel Klettergerüst-Fangen!|Stürze auf den Boden außerhalb|Ende nach {n} Stürzen außerhalb des Gerüsts'
    ],
    ko: [
      '정글짐 술래잡기|이름 (선택)|난이도|보통|어려움|극한|술래 5회 또는 추락 4회면 종료|게임 시작|게임 설명|설정|X에 공유|순위표',
      '2분이 지났을 때 도망치는 쪽이면 이깁니다.|왼쪽 스틱|모든 방향으로 이동합니다. 정글짐 안에서는 자동으로 몸을 낮춰 봉 아래로 지나갑니다.|오른쪽 스틱|위아래로 오르내리고 좌우로 시점을 돌립니다.|술래가 되면|빨간 술래에게 잡히면 역할이 바뀝니다. 가까운 상대에게 다가가 「터치!」를 누르세요. 잡은 사람은 회색으로 바뀌고 최대 5초간 보호됩니다.|보통에서는 화살표가 술래 방향을 가리킵니다. 어려움에는 화살표가 없습니다. 극한에서는 상대가 다섯 명이고 3D 지도를 쓸 수 있습니다. 되잡기는 금지됩니다. 술래가 5번 되거나 정글짐 밖 땅에 4번 떨어지면 즉시 끝납니다.|점수와 칭호|도망 +2점/초, 술래 −1점/초, 잡기 +3점. 시작 3초 뒤부터 정글짐 밖 지면에 나가면 −2점, 도망치는 동안 밖에 있으면 −1점/초입니다. 최소 1점, 승리 보너스 +30/+45/+60점. 칭호는 10점부터, 최고는 260점입니다.|마우스·WASD로 이동 · 화살표로 오르내리기와 회전 · 클릭 또는 Enter로 잡기|홈으로 돌아가기',
      '이동|오르기 / 회전|오르기|내려가기|손 뻗기|터치!|3D 지도|나|술래|다른 사람|전체 화면|소리 전환|일시 정지|도망치는 중|당신이 술래!|보호 {n}초|정글짐 밖에서 감점 중|지면|{n}층|기어서 이동 ({place})|높이: {place}|가장 가까운 상대: {m}m|술래 ({name}): {m}m',
      '도망쳐! 정글짐을 올라가!|{name}에게 바로 되잡기는 금지!|{name}은 보호 중!|{name}이 술래가 됐어요!|술래가 됐어요! 다가가서 터치!|술래가 됐어요! {name}에게 바로 되잡기는 금지!|다시 도망치는 쪽이에요!',
      '계속하기|처음부터 다시|시점 감도|음악 음량|효과음 음량|닫기|결과|획득한 칭호|점수|최고 점수|도망친 시간|술래였던 시간|정글짐 밖 지면|다시 플레이|{mode}에서 승리! (+{bonus}점)|술래인 채로 시간 종료|술래 {n}회로 즉시 종료|이전 점수제 기록 {n}점|{n}초|{n}회|터치 성공|술래가 된 횟수|되잡기 금지|보호 중|정글짐 술래잡기를 해 봐요!|정글짐 밖 지면에 떨어진 횟수|정글짐 밖 지면에 {n}회 떨어져 즉시 종료'
    ],
    ru: [
      'Догонялки на лазалке|Имя (необязательно)|Сложность|Обычная|Сложная|Экстрим|Конец после 5 поимок или 4 падений|Играть|Как играть|Настройки|Поделиться в X|Рейтинг',
      'Победите, если через две минуты вы всё ещё убегаете.|Левый стик|Двигайтесь в любом направлении. Под перекладинами вы автоматически пригибаетесь.|Правый стик|Вверх и вниз — подняться или спуститься, влево и вправо — повернуться.|Если вы водите|Красный игрок водит. Если он вас осалит, подойдите к другому игроку и нажмите «Осалить!». Тот, кто только что осалил, становится серым и защищён до 5 секунд.|На обычной сложности стрелка показывает водящего. На сложной стрелки нет. В экстриме пять соперников и 3D-карта. Нельзя осалить в ответ. Игра сразу заканчивается, если вы стали водящим пять раз или упали на землю вне лазалки четыре раза.|Очки и звания|Побег: +2 очка/с. Водящий: −1 очко/с. Поимка: +3 очка. После 3 с выход на землю стоит 2 очка, а бег вне лазалки — 1 очко/с. Минимум 1 очко. Бонус +30/+45/+60. Звания от 10 до 260 очков.|Мышь или WASD — движение · Стрелки — подъём и поворот · Щелчок или Enter — осалить|На главную',
      'Движение|Подъём / поворот|Вверх|Вниз|Протянуть руку|Осалить!|3D-карта|Вы|Водящий|Другие|Во весь экран|Вкл./выкл. звук|Пауза|Убегаете|Вы водите!|Защита {n} с|Вне лазалки: теряете очки|Земля|Уровень {n}|Пригнувшись ({place})|Высота: {place}|Ближайший игрок: {m} м|Водящий ({name}): {m} м',
      'Бегите! Забирайтесь на лазалку!|Нельзя осалить {name} в ответ!|У {name} действует защита!|Теперь водит {name}!|Вы водите! Подойдите и осальте соперника!|Вы водите! Нельзя осалить {name} в ответ!|Вы снова убегаете!',
      'Продолжить|Начать заново|Чувствительность поворота|Громкость музыки|Громкость эффектов|Закрыть|Результат|Полученное звание|Очки|Рекорд|Время побега|Время водящим|На земле вне лазалки|Играть снова|Победа ({mode})! (+{bonus} очк.)|Время истекло, пока вы водили|Конец после {n} поимок|Старый рекорд: {n} очк.|{n} с|{n}×|Успешные поимки|Сколько раз вас поймали|Без ответа|Защита|Сыграйте в «Догонялки на лазалке»!|Падения на землю вне лазалки|Конец после {n} падений вне лазалки'
    ],
    it: [
      'Acchiapparella sulle sbarre|Nome (facoltativo)|Difficoltà|Normale|Difficile|Estrema|Fine dopo 5 catture subite o 4 cadute|Inizia|Come si gioca|Impostazioni|Condividi su X|Classifica',
      'Vinci se alla fine dei due minuti sei ancora in fuga.|Levetta sinistra|Muoviti in ogni direzione. Sotto le sbarre ti abbassi automaticamente.|Levetta destra|Su e giù per salire e scendere, a destra e sinistra per girarti.|Quando tocca a te|Il giocatore rosso acchiappa. Se ti prende, avvicinati a un altro e premi Prendi! Chi ha appena acchiappato diventa grigio ed è protetto fino a 5 secondi.|In Normale una freccia indica chi acchiappa. In Difficile non c’è. In Estrema ci sono cinque avversari e una mappa 3D. Non puoi riprendere chi ti ha preso. La partita finisce alla quinta cattura subita o alla quarta caduta a terra fuori dalle sbarre.|Punti e titoli|Fuga: +2 pt/s. Inseguimento: −1 pt/s. Cattura: +3 pt. Dopo 3 s, uscire a terra costa 2 pt e 1 pt/s mentre fuggi. Minimo: 1 pt. Bonus: +30/+45/+60 pt. I titoli vanno da 10 a 260 pt.|Mouse o WASD per muoverti · Frecce per arrampicarti e girarti · Clic o Invio per acchiappare|Torna alla home',
      'Movimento|Sali / gira|Sali|Scendi|Allunga la mano|Prendi!|Mappa 3D|Tu|Insegue|Altri|Schermo intero|Attiva o disattiva audio|Pausa|In fuga|Tocca a te acchiappare!|Protetto per {n}s|Fuori dalle sbarre: perdi punti|Terra|Livello {n}|Accovacciato ({place})|Altezza: {place}|Avversario più vicino: {m} m|Insegue ({name}): {m} m',
      'Scappa! Arrampicati!|Non puoi riprendere {name}!|{name} è protetto!|Ora acchiappa {name}!|Tocca a te! Avvicinati e acchiappa qualcuno!|Tocca a te! Non puoi riprendere {name}!|Sei di nuovo in fuga!',
      'Riprendi|Ricomincia|Sensibilità di rotazione|Volume musica|Volume effetti|Chiudi|Risultato|Titolo ottenuto|Punteggio|Record|Tempo in fuga|Tempo a inseguire|A terra fuori|Gioca ancora|Vittoria in {mode}! (+{bonus} pt)|Tempo scaduto mentre inseguivi|Fine dopo {n} catture subite|Record precedente: {n} pt|{n}s|{n}×|Catture riuscite|Catture subite|Niente risposte|Protetto|Gioca ad Acchiapparella sulle sbarre!|Cadute a terra fuori dalle sbarre|Fine dopo {n} cadute fuori dalle sbarre'
    ],
    'zh-Hant': [
      '攀爬架鬼抓人|名字（選填）|難度|普通|困難|極難|當鬼5次或摔出去4次即結束|開始遊戲|玩法說明|設定|分享到 X|排行榜',
      '兩分鐘結束時仍是逃跑的一方即可獲勝。|左搖桿|往各個方向移動。在攀爬架裡會自動壓低身體鑽過橫桿。|右搖桿|上下攀爬，左右轉動視角。|當鬼後怎麼做|紅色玩家是鬼。被抓後，靠近其他玩家並按「抓人！」交接。剛抓人的玩家會變灰，最多受保護5秒。|普通模式的箭頭會指出鬼的方向，困難模式沒有箭頭。極難模式有五名對手和3D地圖，不能反抓剛抓你的人。第5次當鬼或第4次摔到攀爬架外的地面時，遊戲立即結束。|分數和稱號|逃跑每秒+2分，當鬼每秒−1分，抓到人+3分。開局3秒後，走出攀爬架到地面扣2分，逃跑方在外面每秒再扣1分。最低1分，獲勝獎勵+30/+45/+60分。稱號從10分升級，最高260分。|滑鼠或WASD移動 · 方向鍵攀爬和轉向 · 點擊或Enter抓人|返回首頁',
      '移動|攀爬 / 轉向|上爬|下爬|伸手|抓人！|3D地圖|自己|鬼|其他人|全螢幕|聲音開關|暫停|逃跑方|你是鬼！|保護 {n}秒|離開攀爬架，扣分中|地面|第{n}層|低身移動（{place}）|高度：{place}|最近可抓的玩家：{m}公尺|鬼（{name}）：{m}公尺',
      '快跑！爬上攀爬架！|不能反抓{name}！|{name}在保護中！|{name}成了鬼！|你是鬼！快靠近對手抓人！|你是鬼！不能反抓{name}！|回到逃跑方了！',
      '繼續|重新開始|視角靈敏度|音樂音量|音效音量|關閉|結果|獲得的稱號|分數|最高分|逃跑時間|當鬼時間|架外地面|再玩一次|{mode}獲勝！ (+{bonus}分)|時間到時仍是鬼|第{n}次當鬼立即結束|舊計分紀錄 {n}分|{n}秒|{n}次|成功抓人|當鬼次數|不能反抓|受保護|一起來玩攀爬架鬼抓人！|摔到架外地面的次數|第{n}次摔到架外地面，遊戲立即結束'
    ],
    id: [
      'Kejar-kejaran di arena panjat|Nama (opsional)|Kesulitan|Normal|Sulit|Ekstrem|Tamat setelah 5 kali tertangkap atau 4 kali jatuh|Mulai|Cara bermain|Pengaturan|Bagikan di X|Peringkat',
      'Kamu menang jika masih menjadi pelari saat dua menit habis.|Stik kiri|Bergerak ke segala arah. Kamu otomatis merunduk di bawah palang.|Stik kanan|Ke atas atau bawah untuk memanjat dan turun. Ke samping untuk berputar.|Saat jadi pengejar|Pemain merah adalah pengejar. Jika tertangkap, dekati pemain lain lalu tekan Tangkap! Penangkap sebelumnya jadi abu-abu dan terlindungi hingga 5 detik.|Di Normal, panah menunjukkan arah pengejar. Di Sulit, panah hilang. Ekstrem memiliki lima lawan dan peta 3D. Balas tangkap dilarang. Ronde langsung tamat jika kamu tertangkap lima kali atau jatuh ke tanah di luar arena empat kali.|Skor dan gelar|Berlari: +2 poin/dtk. Mengejar: −1 poin/dtk. Menangkap: +3 poin. Setelah 3 detik, keluar ke tanah mengurangi 2 poin dan 1 poin/dtk saat berlari. Minimum: 1 poin. Bonus: +30/+45/+60 poin. Gelar dari 10 hingga 260 poin.|Mouse/WASD untuk bergerak · Tombol panah untuk memanjat dan berputar · Klik/Enter untuk menangkap|Kembali ke beranda',
      'Bergerak|Panjat / putar|Naik|Turun|Ulurkan tangan|Tangkap!|Peta 3D|Kamu|Pengejar|Pemain lain|Layar penuh|Aktifkan atau matikan suara|Jeda|Pelari|Kamu jadi pengejar!|Terlindungi {n} dtk|Di luar arena: poin berkurang|Tanah|Tingkat {n}|Merunduk ({place})|Ketinggian: {place}|Pelari terdekat: {m} m|Pengejar ({name}): {m} m',
      'Lari! Panjat arena!|Kamu tidak boleh balas menangkap {name}!|{name} sedang terlindungi!|{name} jadi pengejar!|Kamu jadi pengejar! Dekati dan tangkap!|Kamu jadi pengejar! Jangan balas tangkap {name}!|Kamu kembali jadi pelari!',
      'Lanjutkan|Ulangi|Sensitivitas putar|Volume musik|Volume efek|Tutup|Hasil|Gelar yang diraih|Skor|Skor tertinggi|Waktu berlari|Waktu mengejar|Di tanah luar arena|Main lagi|Menang di mode {mode}! (+{bonus} poin)|Waktu habis saat kamu mengejar|Selesai setelah {n} kali tertangkap|Rekor lama: {n} poin|{n} dtk|{n}×|Berhasil menangkap|Jumlah tertangkap|Dilarang membalas|Terlindungi|Ayo main kejar-kejaran di arena panjat!|Jatuh ke tanah di luar arena|Tamat setelah {n} kali jatuh di luar arena'
    ],
    tr: [
      'Tırmanma parkında ebe|Ad (isteğe bağlı)|Zorluk|Normal|Zor|Ekstrem|5 kez ebe olunca veya 4 kez düşünce biter|Başla|Nasıl oynanır?|Ayarlar|X’te paylaş|Sıralama',
      'İki dakika bittiğinde kaçan taraftaysan kazanırsın.|Sol kol|Her yöne hareket et. Çubukların altından otomatik olarak eğilerek geçersin.|Sağ kol|Yukarı ve aşağı tırman, sağa ve sola dön.|Ebe olunca|Kırmızı oyuncu ebedir. Yakalandığında başka birine yaklaş ve Yakala! düğmesine bas. Önceki ebe gri olur ve 5 saniyeye kadar korunur.|Normalde ok ebeyi gösterir. Zorda ok bulunmaz. Ekstrem modda beş rakip ve 3D harita vardır. Seni yakalayanı geri yakalayamazsın. Beş kez ebe olursan veya parkın dışındaki zemine dört kez düşersen oyun hemen sona erer.|Puan ve unvanlar|Kaçış: +2 puan/sn. Ebe: −1 puan/sn. Yakalama: +3 puan. 3 sn sonra dışarıda yere inmek 2 puan, kaçarken dışarıda kalmak 1 puan/sn götürür. En az 1 puan. Bonus +30/+45/+60. Unvanlar 10 ile 260 puan arasında.|Fare/WASD ile hareket · Oklarla tırman ve dön · Tıkla/Enter ile yakala|Ana sayfaya dön',
      'Hareket|Tırman / dön|Yukarı|Aşağı|Elini uzat|Yakala!|3D harita|Sen|Ebe|Diğerleri|Tam ekran|Sesi aç/kapat|Duraklat|Kaçıyorsun|Sen ebesin!|{n} sn koruma|Park dışında: puan düşüyor|Zemin|Kat {n}|Eğilerek ({place})|Yükseklik: {place}|En yakın rakip: {m} m|Ebe ({name}): {m} m',
      'Kaç! Parka tırman!|{name} adlı oyuncuyu geri yakalayamazsın!|{name} korunuyor!|{name} ebe oldu!|Sen ebesin! Yaklaş ve birini yakala!|Sen ebesin! {name} adlı oyuncuyu geri yakalayamazsın!|Yeniden kaçan taraftasın!',
      'Devam et|Yeniden başla|Dönüş hassasiyeti|Müzik sesi|Efekt sesi|Kapat|Sonuç|Kazanılan unvan|Puan|Rekor|Kaçış süresi|Ebe kalma süresi|Dışarıda yerde|Tekrar oyna|{mode} tamamlandı! (+{bonus} puan)|Ebe iken süre doldu|{n} kez ebe oldun, oyun bitti|Eski rekor: {n} puan|{n} sn|{n}×|Başarılı yakalama|Ebe olma sayısı|Geri yakalama yok|Korunuyor|Tırmanma parkında ebe oynamaya gel!|Parkın dışında zemine düşüşler|Parkın dışına {n} kez düştün, oyun bitti'
    ],
    vi: [
      'Đuổi bắt trên giàn leo|Tên (không bắt buộc)|Độ khó|Thường|Khó|Cực khó|Kết thúc sau 5 lần bị bắt hoặc 4 lần rơi|Bắt đầu|Cách chơi|Cài đặt|Chia sẻ trên X|Bảng xếp hạng',
      'Bạn thắng nếu vẫn đang chạy trốn khi hết hai phút.|Cần trái|Di chuyển theo mọi hướng. Bạn tự cúi xuống khi đi dưới các thanh giàn leo.|Cần phải|Gạt lên hoặc xuống để leo, gạt trái hoặc phải để xoay.|Khi đến lượt bạn đuổi|Người màu đỏ là người đuổi. Khi bị bắt, đến gần một người khác và nhấn Bắt! Người vừa bắt bạn chuyển màu xám và được bảo vệ tối đa 5 giây.|Ở mức Thường, mũi tên chỉ hướng người đuổi. Mức Khó không có mũi tên. Cực khó có năm đối thủ và bản đồ 3D. Không được bắt lại người vừa bắt bạn. Ván kết thúc ngay ở lần thứ năm bị bắt hoặc lần thứ tư rơi xuống đất ngoài giàn.|Điểm và danh hiệu|Chạy trốn: +2 điểm/giây. Đuổi: −1 điểm/giây. Bắt được: +3 điểm. Sau 3 giây, ra đất ngoài giàn mất 2 điểm, khi chạy ngoài đó mất 1 điểm/giây. Tối thiểu 1 điểm. Thắng được +30/+45/+60 điểm. Danh hiệu từ 10 đến 260 điểm.|Chuột/WASD để đi · Phím mũi tên để leo và xoay · Nhấp hoặc Enter để bắt|Về trang chủ',
      'Di chuyển|Leo / xoay|Leo lên|Leo xuống|Vươn tay|Bắt!|Bản đồ 3D|Bạn|Người đuổi|Người khác|Toàn màn hình|Bật/tắt âm thanh|Tạm dừng|Đang chạy trốn|Bạn là người đuổi!|Bảo vệ {n} giây|Ngoài giàn leo: đang bị trừ điểm|Mặt đất|Tầng {n}|Cúi người ({place})|Độ cao: {place}|Đối thủ gần nhất: {m} m|Người đuổi ({name}): {m} m',
      'Chạy đi! Leo lên giàn!|Bạn không được bắt lại {name}!|{name} đang được bảo vệ!|{name} là người đuổi!|Bạn là người đuổi! Tiến lại gần và bắt!|Bạn là người đuổi! Không được bắt lại {name}!|Bạn lại là người chạy trốn!',
      'Tiếp tục|Chơi lại từ đầu|Độ nhạy khi xoay|Âm lượng nhạc|Âm lượng hiệu ứng|Đóng|Kết quả|Danh hiệu đạt được|Điểm|Điểm cao nhất|Thời gian chạy trốn|Thời gian đuổi|Mặt đất ngoài giàn|Chơi lại|Thắng mức {mode}! (+{bonus} điểm)|Hết giờ khi bạn đang đuổi|Kết thúc sau {n} lần bị bắt|Kỷ lục cũ: {n} điểm|{n} giây|{n} lần|Số lần bắt được|Số lần bị bắt|Không bắt lại|Được bảo vệ|Cùng chơi Đuổi bắt trên giàn leo!|Số lần rơi xuống đất ngoài giàn|Kết thúc sau {n} lần rơi ngoài giàn'
    ],
    th: [
      'วิ่งไล่จับบนโครงปีน|ชื่อ (ไม่บังคับ)|ระดับความยาก|ปกติ|ยาก|ยากสุด|จบเมื่อถูกจับ 5 ครั้งหรือตก 4 ครั้ง|เริ่มเกม|วิธีเล่น|ตั้งค่า|แชร์บน X|อันดับ',
      'หากยังเป็นฝ่ายหนีเมื่อครบสองนาที คุณจะชนะ|คันบังคับซ้าย|ขยับได้ทุกทิศทาง เมื่ออยู่ในโครงปีนจะก้มลอดคานให้อัตโนมัติ|คันบังคับขวา|ขยับขึ้นลงเพื่อปีน ซ้ายขวาเพื่อหมุนมุมมอง|เมื่อเป็นคนไล่|ผู้เล่นสีแดงคือคนไล่ ถ้าถูกจับ ให้เข้าใกล้คนอื่นแล้วกดจับ! คนที่เพิ่งจับคุณจะเป็นสีเทาและได้รับการป้องกันสูงสุด 5 วินาที|ระดับปกติมีลูกศรชี้คนไล่ ระดับยากไม่มีลูกศร ระดับยากสุดมีคู่แข่งห้าคนและแผนที่ 3 มิติ ห้ามจับคืนคนที่เพิ่งจับคุณ เกมจะจบทันทีเมื่อถูกจับครั้งที่ห้าหรือตกถึงพื้นนอกโครงครั้งที่สี่|คะแนนและฉายา|หนี +2 คะแนน/วินาที ไล่ −1 คะแนน/วินาที จับสำเร็จ +3 คะแนน หลัง 3 วินาที ลงพื้นนอกโครงเสีย 2 คะแนน และถ้าเป็นฝ่ายหนีก็เสียอีก 1 คะแนน/วินาที ขั้นต่ำ 1 คะแนน โบนัสชนะ +30/+45/+60 คะแนน ฉายาเริ่มที่ 10 และสูงสุด 260 คะแนน|เมาส์/WASD เพื่อเดิน · ปุ่มลูกศรเพื่อปีนและหมุน · คลิกหรือ Enter เพื่อจับ|กลับหน้าหลัก',
      'เคลื่อนที่|ปีน / หมุน|ขึ้น|ลง|ยื่นมือ|จับ!|แผนที่ 3 มิติ|คุณ|คนไล่|คนอื่น|เต็มจอ|เปิด/ปิดเสียง|หยุดชั่วคราว|ฝ่ายหนี|คุณเป็นคนไล่!|ป้องกัน {n} วิ|อยู่นอกโครง กำลังเสียคะแนน|พื้น|ชั้น {n}|ก้มลอด ({place})|ความสูง: {place}|คนหนีใกล้สุด: {m} ม.|คนไล่ ({name}): {m} ม.',
      'หนีเร็ว! ปีนขึ้นโครง!|ห้ามจับ {name} คืน!|{name} ได้รับการป้องกัน!|{name} เป็นคนไล่!|คุณเป็นคนไล่! เข้าใกล้แล้วจับ!|คุณเป็นคนไล่! ห้ามจับ {name} คืน!|คุณกลับมาเป็นฝ่ายหนี!',
      'เล่นต่อ|เริ่มใหม่|ความไวในการหมุน|ระดับเสียงเพลง|ระดับเสียงเอฟเฟกต์|ปิด|ผลการเล่น|ฉายาที่ได้รับ|คะแนน|คะแนนสูงสุด|เวลาที่หนี|เวลาที่ไล่|บนพื้นนอกโครง|เล่นอีกครั้ง|ชนะระดับ {mode}! (+{bonus} คะแนน)|หมดเวลาขณะเป็นคนไล่|จบหลังถูกจับ {n} ครั้ง|สถิติแบบเดิม: {n} คะแนน|{n} วิ|{n} ครั้ง|จำนวนที่จับได้|จำนวนครั้งที่ถูกจับ|ห้ามจับคืน|ป้องกัน|มาเล่นวิ่งไล่จับบนโครงปีนกัน!|จำนวนครั้งที่ตกถึงพื้นนอกโครง|จบเกมทันทีเมื่อตกนอกโครง {n} ครั้ง'
    ]
  };

  const RANKS = {
    en: 'Beginner|Gym Explorer|Rookie Crawler|Quick Kid|Junior Climber|Bar Master|Dodge Expert|High-Flying Eagle|Speed Star|Jungle Ninja|Park Hero|Escape King|Gym Champion|Flying Dragon|Tag Legend|Cosmic Master',
    es: 'Principiante|Explorador del parque|Aprendiz de esquiva|Corredor veloz|Joven escalador|Maestro de las barras|Experto en esquivar|Águila en vuelo|Estrella veloz|Ninja del parque|Héroe del parque|Rey de la huida|Campeón del parque|Dragón volador|Leyenda del pilla-pilla|Maestro cósmico',
    'pt-BR': 'Iniciante|Explorador do parque|Aprendiz de esquiva|Corredor veloz|Jovem escalador|Mestre das barras|Especialista em esquiva|Águia dos céus|Estrela veloz|Ninja do parque|Herói do parque|Rei da fuga|Campeão do parque|Dragão voador|Lenda do pega-pega|Mestre cósmico',
    'zh-Hans': '见习挑战者|攀爬架探险家|低身新手|跑步小将|攀爬小猴|横杆高手|闪避达人|高空飞鹰|速度之星|丛林忍者|公园英雄|无敌逃跑王|攀爬架冠军|飞天巨龙|捉人传奇|宇宙第一高手',
    fr: 'Débutant|Explorateur du portique|Apprenti de l’esquive|Jeune sprinteur|Jeune grimpeur|Maître des barres|As de l’esquive|Aigle des hauteurs|Étoile de la vitesse|Ninja du portique|Héros du parc|Roi de la fuite|Champion du portique|Dragon volant|Légende du chat|Maître cosmique',
    de: 'Anfänger|Gerüst-Entdecker|Ausweich-Neuling|Flotter Flitzer|Jungkletterer|Stangenmeister|Ausweichprofi|Höhenadler|Tempo-Star|Dschungel-Ninja|Parkheld|Fluchtkönig|Gerüst-Champion|Flugdrache|Fanglegende|Kosmischer Meister',
    ko: '견습 도전자|정글짐 탐험가|기어가기 새내기|달리기 선수|꼬마 등반가|철봉 고수|회피 달인|높이 나는 독수리|스피드 스타|정글 닌자|공원 영웅|무적 도망왕|정글짐 챔피언|하늘을 나는 용|술래잡기 전설|우주 최고의 달인',
    ru: 'Новичок|Исследователь лазалки|Ученик уклонения|Юный бегун|Юный скалолаз|Мастер перекладин|Ас уклонения|Высокий орёл|Звезда скорости|Ниндзя джунглей|Герой парка|Король побега|Чемпион лазалки|Летучий дракон|Легенда догонялок|Космический мастер',
    it: 'Principiante|Esploratore del parco|Apprendista della schivata|Giovane velocista|Giovane scalatore|Maestro delle sbarre|Asso della schivata|Aquila in volo|Stella della velocità|Ninja del parco|Eroe del parco|Re della fuga|Campione del parco|Drago volante|Leggenda dell’acchiapparella|Maestro cosmico',
    'zh-Hant': '見習挑戰者|攀爬架探險家|低身新手|跑步小將|攀爬小猴|橫桿高手|閃避達人|高空飛鷹|速度之星|叢林忍者|公園英雄|無敵逃跑王|攀爬架冠軍|飛天巨龍|鬼抓人傳奇|宇宙第一高手',
    id: 'Pemula|Penjelajah arena|Pemula mengelak|Pelari cilik|Pemanjat muda|Jagoan palang|Ahli mengelak|Elang terbang tinggi|Bintang kecepatan|Ninja rimba|Pahlawan taman|Raja pelarian|Juara arena|Naga terbang|Legenda kejar-kejaran|Mahaguru kosmik',
    tr: 'Çaylak|Park kâşifi|Kaçış çırağı|Hızlı çocuk|Genç tırmanıcı|Çubuk ustası|Sıyrılma uzmanı|Yüksek uçan kartal|Hız yıldızı|Orman ninjası|Park kahramanı|Kaçış kralı|Tırmanma şampiyonu|Uçan ejderha|Ebe oyunu efsanesi|Kozmik usta',
    vi: 'Tân binh|Nhà thám hiểm giàn leo|Học việc né tránh|Vận động viên nhí|Tay leo nhí|Bậc thầy xà ngang|Chuyên gia né tránh|Đại bàng bay cao|Ngôi sao tốc độ|Ninja rừng xanh|Anh hùng công viên|Vua chạy trốn|Vô địch giàn leo|Rồng bay|Huyền thoại đuổi bắt|Bậc thầy vũ trụ',
    th: 'มือใหม่|นักสำรวจโครงปีน|นักหลบฝึกหัด|นักวิ่งรุ่นจิ๋ว|นักปีนรุ่นจิ๋ว|เจ้าแห่งคาน|ยอดนักหลบ|อินทรีเหินฟ้า|ดาวแห่งความเร็ว|นินจาป่า|ฮีโร่สนามเด็กเล่น|ราชาแห่งการหนี|แชมป์โครงปีน|มังกรบิน|ตำนานไล่จับ|ปรมาจารย์จักรวาล'
  };

  const SPEECH = {
    en: 'Catch me!|Too slow!|Up we go!|That was close!|Over here!|I’m out of here!',
    es: '¡Atrápame!|¡Qué lento!|¡Arriba!|¡Por poco!|¡Por aquí!|¡Me voy!',
    'pt-BR': 'Pode me pegar!|Muito lento!|Vamos subir!|Foi por pouco!|Aqui!|Fui!',
    'zh-Hans': '来抓我呀！|太慢啦！|我往上爬！|好险！|我在这里！|先走啦！',
    fr: 'Attrape-moi !|Trop lent !|Je grimpe !|C’était juste !|Par ici !|Je file !',
    de: 'Fang mich!|Zu langsam!|Ich klettere hoch!|Das war knapp!|Hier drüben!|Ich bin weg!',
    ko: '잡아 봐!|너무 느려!|위로 올라가자!|아슬아슬했어!|이쪽이야!|난 간다!',
    ru: 'Поймай меня!|Медленно!|Лезу вверх!|Чуть не поймали!|Я здесь!|Я убегаю!',
    it: 'Prendimi!|Troppo lento!|Si sale!|Per un pelo!|Da questa parte!|Io scappo!',
    'zh-Hant': '來抓我呀！|太慢啦！|我往上爬！|好險！|我在這裡！|先走啦！',
    id: 'Tangkap aku!|Kurang cepat!|Aku naik!|Hampir saja!|Di sini!|Aku pergi dulu!',
    tr: 'Yakalasana!|Çok yavaşsın!|Yukarı çıkıyorum!|Çok yakındı!|Buradayım!|Ben kaçıyorum!',
    vi: 'Bắt mình đi!|Chậm quá!|Leo lên nào!|Suýt nữa!|Ở đây nè!|Mình chạy đây!',
    th: 'จับให้ได้สิ!|ช้าไปแล้ว!|ปีนขึ้นไปกัน!|เกือบไปแล้ว!|ทางนี้!|ไปก่อนนะ!'
  };

  const STATUS = {
    ja: ['ランキング（準備中）', '3D画面を表示できません。ページを読み込み直すか、別のブラウザで開いてください。'],
    en: ['Rankings (coming soon)', 'The 3D view could not start. Reload the page or open it in another browser.'],
    es: ['Clasificación (próximamente)', 'No se pudo iniciar la vista 3D. Recarga la página o ábrela en otro navegador.'],
    'pt-BR': ['Classificação (em breve)', 'Não foi possível iniciar a vista 3D. Recarregue a página ou abra em outro navegador.'],
    'zh-Hans': ['排行榜（准备中）', '无法启动 3D 画面。请重新加载页面，或换一个浏览器打开。'],
    fr: ['Classement (bientôt)', 'La vue 3D n’a pas pu démarrer. Rechargez la page ou essayez un autre navigateur.'],
    de: ['Rangliste (in Vorbereitung)', 'Die 3D-Ansicht konnte nicht starten. Lade die Seite neu oder öffne sie in einem anderen Browser.'],
    ko: ['순위표 (준비 중)', '3D 화면을 시작할 수 없습니다. 페이지를 새로고침하거나 다른 브라우저에서 열어 주세요.'],
    ru: ['Рейтинг (скоро)', 'Не удалось открыть 3D-сцену. Перезагрузите страницу или откройте её в другом браузере.'],
    it: ['Classifica (in arrivo)', 'Impossibile avviare la vista 3D. Ricarica la pagina o aprila in un altro browser.'],
    'zh-Hant': ['排行榜（準備中）', '無法啟動 3D 畫面。請重新載入頁面，或換一個瀏覽器開啟。'],
    id: ['Peringkat (segera hadir)', 'Tampilan 3D tidak dapat dimulai. Muat ulang halaman atau buka di peramban lain.'],
    tr: ['Sıralama (yakında)', '3B görünüm başlatılamadı. Sayfayı yenileyin veya başka bir tarayıcıda açın.'],
    vi: ['Bảng xếp hạng (sắp có)', 'Không thể mở màn hình 3D. Hãy tải lại trang hoặc mở bằng trình duyệt khác.'],
    th: ['อันดับ (เร็ว ๆ นี้)', 'เปิดมุมมอง 3 มิติไม่ได้ โปรดโหลดหน้าใหม่หรือเปิดในเบราว์เซอร์อื่น']
  };

  const RANKING_LABELS = {
    ja: 'プレイ回数|詳細ランキング|再試行|送信中…|記録しました|送信できませんでした|記録はまだありません|ランキングを読み込めませんでした|以前の共通記録 {n}pt|落下回数',
    en: 'Plays|Full rankings|Retry|Submitting…|Score saved|Could not submit score|No records yet|Could not load rankings|Previous overall best {n}pt|Falls',
    es: 'Partidas|Clasificación completa|Reintentar|Enviando…|Puntuación guardada|Error de envío|Aún no hay récords|Error al cargar la clasificación|Récord general anterior {n}pt|Caídas',
    'pt-BR': 'Partidas|Classificação completa|Tentar de novo|Enviando…|Pontuação salva|Falha ao enviar|Ainda sem recordes|Falha ao carregar a classificação|Recorde geral anterior {n}pt|Quedas',
    'zh-Hans': '游玩次数|详细排行榜|重试|正在提交…|已保存成绩|提交失败|暂无记录|无法加载排行榜|之前的总纪录 {n}pt|跌落次数',
    fr: 'Parties|Classement complet|Réessayer|Envoi…|Score enregistré|Échec de l’envoi|Aucun record|Classement indisponible|Ancien record général {n}pt|Chutes',
    de: 'Spiele|Vollständige Rangliste|Erneut versuchen|Wird gesendet…|Punktzahl gespeichert|Senden fehlgeschlagen|Noch keine Rekorde|Rangliste nicht geladen|Bisherige Gesamtbestleistung {n}pt|Stürze',
    ko: '플레이 횟수|상세 순위표|다시 시도|전송 중…|점수 저장 완료|점수 전송 실패|아직 기록이 없습니다|순위표를 불러올 수 없습니다|이전 전체 최고 기록 {n}pt|낙하 횟수',
    ru: 'Игры|Полный рейтинг|Повторить|Отправка…|Результат сохранён|Не удалось отправить|Записей пока нет|Рейтинг недоступен|Прежний общий рекорд {n}pt|Падения',
    it: 'Partite|Classifica completa|Riprova|Invio…|Punteggio salvato|Invio non riuscito|Nessun record|Classifica non disponibile|Record generale precedente {n}pt|Cadute',
    'zh-Hant': '遊玩次數|詳細排行榜|重試|正在提交…|已儲存成績|提交失敗|暫無紀錄|無法載入排行榜|之前的總紀錄 {n}pt|跌落次數',
    id: 'Jumlah main|Peringkat lengkap|Coba lagi|Mengirim…|Skor tersimpan|Skor gagal dikirim|Belum ada rekor|Peringkat gagal dimuat|Rekor umum sebelumnya {n}pt|Jatuh',
    tr: 'Oynanış sayısı|Tam sıralama|Tekrar dene|Gönderiliyor…|Puan kaydedildi|Puan gönderilemedi|Henüz kayıt yok|Sıralama yüklenemedi|Önceki genel rekor {n}pt|Düşüş',
    vi: 'Lượt chơi|Bảng xếp hạng đầy đủ|Thử lại|Đang gửi…|Đã lưu điểm|Không thể gửi điểm|Chưa có kỷ lục|Không thể tải bảng xếp hạng|Kỷ lục chung cũ {n}pt|Lần rơi',
    th: 'จำนวนครั้งที่เล่น|อันดับทั้งหมด|ลองอีกครั้ง|กำลังส่ง…|บันทึกคะแนนแล้ว|ส่งคะแนนไม่สำเร็จ|ยังไม่มีสถิติ|โหลดอันดับไม่สำเร็จ|สถิติรวมเดิม {n}pt|จำนวนครั้งที่ตก'
  };
  const RANKING_KEYS = 'plays rankingDetail retry submitting submitted submitFailed noRecords boardFailed oldRecord shortFalls'.split(' ');

  const MESSAGES = Object.fromEntries(Object.entries(DATA).map(([language, groups]) => {
    const entries = GROUPS.flatMap((keys, index) => {
      const words = groups[index].split('|');
      return keys.split(' ').map((key, position) => [key, words[position]]);
    });
    const [rankingPending, graphicsUnavailable] = STATUS[language];
    const labels = RANKING_LABELS[language].split('|');
    const ranking = Object.fromEntries(RANKING_KEYS.map((key, index) => [key, labels[index]]));
    return [language, { ...Object.fromEntries(entries), ...ranking, rankingPending, graphicsUnavailable }];
  }));
  const localizedRanks = Object.fromEntries(Object.entries(RANKS).map(([language, value]) => [language, value.split('|')]));
  const localizedSpeech = Object.fromEntries(Object.entries(SPEECH).map(([language, value]) => [language, value.split('|')]));
  const storageKey = 'jungle_gym_tag_language';
  const select = document.getElementById('language-select');
  const supports = (language) => Object.hasOwn(LANGUAGES, language);

  let saved;
  try { saved = localStorage.getItem(storageKey); } catch (error) {}
  const requested = new URLSearchParams(location.search).get('lang');
  let current = supports(requested) ? requested : supports(saved) ? saved : 'ja';

  function t(key, values = {}) {
    const message = MESSAGES[current][key] ?? MESSAGES.ja[key] ?? key;
    return message.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
  }

  function apply() {
    document.documentElement.lang = current;
    select.value = current;
    document.title = t('title');
    document.querySelectorAll('[data-i18n]').forEach(element => {
      element.textContent = t(element.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(element => {
      const label = t(element.dataset.i18nAria);
      element.setAttribute('aria-label', label);
      if (element.hasAttribute('title')) element.title = label;
    });
  }

  for (const [code, label] of Object.entries(LANGUAGES)) {
    const option = new Option(label, code);
    option.lang = code;
    select.add(option);
  }

  window.JungleLanguage = {
    get current() { return current; },
    set(language) {
      if (!supports(language)) return;
      current = language;
      try { localStorage.setItem(storageKey, language); } catch (error) {}
      const url = new URL(location.href);
      if (language === 'ja') url.searchParams.delete('lang');
      else url.searchParams.set('lang', language);
      history.replaceState(null, '', url);
      apply();
    },
    t,
    rank(index) { return localizedRanks[current]?.[index]; },
    speech() { return localizedSpeech[current]; }
  };
  apply();
})();
