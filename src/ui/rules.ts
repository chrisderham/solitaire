// "How to play": a few short lines per game, in every language. They name what she can see on
// screen (the piles marked A, the face-down pile) rather than the usual card-game words.

import type { GameId } from '../core/game';
import { WORD_BOOKS, currentLanguage, type BookGame, type Language } from './i18n';

/** The rules of the games that keep their own word lists, in one language. */
function bookRules(language: Language): Record<BookGame, readonly string[]> {
  const out = {} as Record<BookGame, readonly string[]>;
  for (const id of Object.keys(WORD_BOOKS) as BookGame[]) {
    out[id] = WORD_BOOKS[id][language].rules;
  }
  return out;
}

type RuleBook = Record<GameId, readonly string[]>;

const EN: RuleBook = {
  klondike: [
    'Goal: move every card onto the four piles marked A, each suit in order from Ace up to King.',
    'In the columns, put a card on one that is one higher and the other colour: a red 6 on a black 7.',
    'Face-up cards in order move together. A face-down card turns over once nothing covers it.',
    'Only a King can go into an empty column, unless you choose Any card in Settings.',
    'Tap the face-down pile to turn cards over. When it runs out, tap its space to go through it again.',
    'Tap a card to move it to the best place, or drag it.',
  ],
  spider: [
    'Goal: build runs from King down to Ace in one suit. A finished run leaves the table by itself.',
    'Put a card on one that is one higher, in any suit.',
    'Cards in order and of the same suit move together.',
    'Any card can go into an empty column.',
    'Tap the face-down pile to deal one more card onto every column.',
    'Tap a card to move it to the best place, or drag it.',
  ],
  freecell: [
    'Goal: move every card onto the four piles marked A, each suit in order from Ace up to King.',
    'Every card is face up. Put a card on one that is one higher and the other colour.',
    'The four spaces without an A are free cells: each holds one card to get it out of the way.',
    'Any card can go into an empty column.',
    'Several cards move together only when there are enough free cells and empty columns to move them one at a time.',
    'Tap a card to move it to the best place, or drag it.',
  ],
  pyramid: [
    'Goal: clear the pyramid.',
    'Remove two cards that add up to 13: tap one, then tap the other. A King (K) is 13, so it goes on its own.',
    'Ace counts 1, Jack (J) 11 and Queen (Q) 12.',
    'Only cards with nothing lying over them can be used.',
    'Tap the face-down pile to turn up a new card, which can be paired too. You can go through the pile as often as you like.',
  ],
  tripeaks: [
    'Goal: clear all three peaks.',
    'Tap a face-up card that is one higher or one lower than the card beside the face-down pile. It moves there and becomes the card to match.',
    'Suits and colours don’t matter, and Ace and King count as next to each other.',
    'Cards turn over once nothing covers them.',
    'No card to play? Tap the face-down pile for a new card. You can only go through it once.',
  ],
  golf: [
    'Goal: clear all seven columns.',
    'Tap the bottom card of a column if it is one higher or one lower than the card beside the face-down pile. It moves there and becomes the card to match.',
    'Suits and colours don’t matter, and Ace and King count as next to each other.',
    'No card to play? Tap the face-down pile for a new card. You can only go through it once.',
  ],
  yukon: [
    'Goal: move every card onto the four piles marked A, each suit in order from Ace up to King.',
    'Put a card on one that is one higher and the other colour: a red 6 on a black 7.',
    'Any face-up card can move, taking all the cards on top of it along, even if they aren’t in order.',
    'Only a King can go into an empty column, unless you choose Any card in Settings.',
    'There is no face-down pile: every card is already on the table.',
    'Tap a card to move it to the best place, or drag it.',
  ],
  mahjong: [
    'Goal: clear every tile.',
    'Tap a free tile, then another free tile with the same picture, to remove them both.',
    'A tile is free when nothing sits on top of it and its left or right side is open. The dark grey tiles aren’t free yet.',
    'Stuck? Press Shuffle to mix up the tiles that are left. Every game can still be cleared.',
    'Undo takes back a pair or a shuffle.',
  ],
  mines: [
    'Goal: dig every square of the field that has no mole under it.',
    'Tap a square to dig it. Your first dig is always safe.',
    'A number tells you how many moles are hiding in the eight squares around it. A square with no number has none, so the squares around it open by themselves.',
    'Sure a mole is there? Press Flag under the field and tap the square, or press and hold the square. Press Dig to go back to digging.',
    'When all of a number’s moles are flagged, tap the number to dig every other square around it.',
    'Dig up a mole and the game stops, but Undo takes it back.',
    'For a smaller or bigger field, choose Easy, Medium or Hard in Settings.',
  ],
  ...bookRules('en'),
};

const PT_BR: RuleBook = {
  klondike: [
    'Objetivo: levar todas as cartas para as quatro pilhas marcadas com A, cada naipe em ordem, do Ás ao Rei.',
    'Nas colunas, coloque uma carta sobre outra de valor logo acima e de outra cor: um 6 vermelho sobre um 7 preto.',
    'Cartas viradas em sequência se movem juntas. Uma carta virada para baixo se vira quando fica descoberta.',
    'Só um Rei pode ir para uma coluna vazia, a não ser que você escolha Qualquer carta nas Configurações.',
    'Toque no monte virado para baixo para virar cartas. Quando ele acabar, toque no espaço vazio para recomeçar.',
    'Toque numa carta para levá-la ao melhor lugar, ou arraste-a.',
  ],
  spider: [
    'Objetivo: montar sequências do Rei ao Ás do mesmo naipe. Uma sequência completa sai da mesa sozinha.',
    'Coloque uma carta sobre outra de valor logo acima, de qualquer naipe.',
    'Cartas em sequência e do mesmo naipe se movem juntas.',
    'Qualquer carta pode ir para uma coluna vazia.',
    'Toque no monte virado para baixo para dar mais uma carta a cada coluna.',
    'Toque numa carta para levá-la ao melhor lugar, ou arraste-a.',
  ],
  freecell: [
    'Objetivo: levar todas as cartas para as quatro pilhas marcadas com A, cada naipe em ordem, do Ás ao Rei.',
    'Todas as cartas estão viradas. Coloque uma carta sobre outra de valor logo acima e de outra cor.',
    'Os quatro espaços sem A são células livres: cada um guarda uma carta para tirá-la do caminho.',
    'Qualquer carta pode ir para uma coluna vazia.',
    'Várias cartas só se movem juntas quando há células livres e colunas vazias suficientes para movê-las uma a uma.',
    'Toque numa carta para levá-la ao melhor lugar, ou arraste-a.',
  ],
  pyramid: [
    'Objetivo: desmontar a pirâmide.',
    'Retire duas cartas que somem 13: toque numa e depois na outra. O Rei (K) vale 13, então sai sozinho.',
    'O Ás vale 1, o Valete (J) 11 e a Dama (Q) 12.',
    'Só podem ser usadas as cartas que não têm nenhuma outra por cima.',
    'Toque no monte virado para baixo para virar uma carta nova, que também pode formar par. Você pode passar pelo monte quantas vezes quiser.',
  ],
  tripeaks: [
    'Objetivo: limpar os três picos.',
    'Toque numa carta virada que seja um valor acima ou abaixo da carta ao lado do monte. Ela vai para lá e passa a ser a carta a combinar.',
    'Naipes e cores não importam, e o Ás e o Rei contam como vizinhos.',
    'As cartas se viram quando ficam descobertas.',
    'Nenhuma jogada? Toque no monte virado para baixo para uma carta nova. O monte só pode ser usado uma vez.',
  ],
  golf: [
    'Objetivo: limpar as sete colunas.',
    'Toque na última carta de uma coluna se ela for um valor acima ou abaixo da carta ao lado do monte. Ela vai para lá e passa a ser a carta a combinar.',
    'Naipes e cores não importam, e o Ás e o Rei contam como vizinhos.',
    'Nenhuma jogada? Toque no monte virado para baixo para uma carta nova. O monte só pode ser usado uma vez.',
  ],
  yukon: [
    'Objetivo: levar todas as cartas para as quatro pilhas marcadas com A, cada naipe em ordem, do Ás ao Rei.',
    'Coloque uma carta sobre outra de valor logo acima e de outra cor: um 6 vermelho sobre um 7 preto.',
    'Qualquer carta virada pode ser movida, levando junto todas as cartas que estão sobre ela, mesmo fora de ordem.',
    'Só um Rei pode ir para uma coluna vazia, a não ser que você escolha Qualquer carta nas Configurações.',
    'Não há monte: todas as cartas já estão na mesa.',
    'Toque numa carta para levá-la ao melhor lugar, ou arraste-a.',
  ],
  mahjong: [
    'Objetivo: retirar todas as peças.',
    'Toque numa peça livre e depois em outra peça livre com o mesmo desenho para retirar as duas.',
    'Uma peça está livre quando não há nada em cima dela e o lado esquerdo ou direito está aberto. As peças mais escuras ainda não estão livres.',
    'Sem saída? Toque em Embaralhar para misturar as peças que restam. O jogo sempre pode ser terminado.',
    'Desfazer volta um par ou um embaralhamento.',
  ],
  mines: [
    'Objetivo: cavar todos os quadrados do campo que não têm toupeira embaixo.',
    'Toque num quadrado para cavar. A primeira cavada é sempre segura.',
    'Um número diz quantas toupeiras estão escondidas nos oito quadrados ao redor. Um quadrado sem número não tem nenhuma, então os quadrados ao redor se abrem sozinhos.',
    'Tem certeza de que há uma toupeira? Toque em Bandeira embaixo do campo e depois no quadrado, ou mantenha o dedo no quadrado. Toque em Cavar para voltar a cavar.',
    'Quando todas as toupeiras de um número estão com bandeira, toque no número para cavar os outros quadrados ao redor.',
    'Se desenterrar uma toupeira, o jogo para, mas Desfazer volta atrás.',
    'Para um campo menor ou maior, escolha Fácil, Médio ou Difícil em Configurações.',
  ],
  ...bookRules('pt-BR'),
};

const IT: RuleBook = {
  klondike: [
    'Scopo: portare tutte le carte sulle quattro pile segnate con A, ogni seme in ordine dall’Asso al Re.',
    'Nelle colonne, metti una carta su una di valore subito superiore e di colore diverso: un 6 rosso su un 7 nero.',
    'Le carte scoperte in ordine si spostano insieme. Una carta coperta si gira quando non ha più niente sopra.',
    'In una colonna vuota può andare solo un Re, a meno che tu non scelga Qualsiasi carta nelle Impostazioni.',
    'Tocca il mazzo coperto per girare le carte. Quando finisce, tocca lo spazio vuoto per ricominciare.',
    'Tocca una carta per mandarla nel posto migliore, oppure trascinala.',
  ],
  spider: [
    'Scopo: formare scale dal Re all’Asso dello stesso seme. Una scala completa lascia il tavolo da sola.',
    'Metti una carta su una di valore subito superiore, di qualsiasi seme.',
    'Le carte in ordine e dello stesso seme si spostano insieme.',
    'In una colonna vuota può andare qualsiasi carta.',
    'Tocca il mazzo coperto per dare un’altra carta a ogni colonna.',
    'Tocca una carta per mandarla nel posto migliore, oppure trascinala.',
  ],
  freecell: [
    'Scopo: portare tutte le carte sulle quattro pile segnate con A, ogni seme in ordine dall’Asso al Re.',
    'Tutte le carte sono scoperte. Metti una carta su una di valore subito superiore e di colore diverso.',
    'I quattro spazi senza A sono celle libere: ognuno tiene una carta per toglierla di mezzo.',
    'In una colonna vuota può andare qualsiasi carta.',
    'Più carte si spostano insieme solo se ci sono abbastanza celle libere e colonne vuote per spostarle una alla volta.',
    'Tocca una carta per mandarla nel posto migliore, oppure trascinala.',
  ],
  pyramid: [
    'Scopo: smontare la piramide.',
    'Togli due carte che sommate fanno 13: tocca una carta, poi l’altra. Il Re (K) vale 13 e se ne va da solo.',
    'L’Asso vale 1, il Fante (J) 11 e la Regina (Q) 12.',
    'Si possono usare solo le carte che non hanno altre carte sopra.',
    'Tocca il mazzo coperto per girare una carta nuova, che può fare coppia anche lei. Puoi ripassare il mazzo tutte le volte che vuoi.',
  ],
  tripeaks: [
    'Scopo: liberare tutte e tre le cime.',
    'Tocca una carta scoperta che valga uno in più o uno in meno della carta accanto al mazzo. Va lì e diventa la nuova carta da abbinare.',
    'Semi e colori non contano, e l’Asso e il Re sono considerati vicini.',
    'Le carte si girano quando non hanno più niente sopra.',
    'Nessuna mossa? Tocca il mazzo coperto per una carta nuova. Il mazzo si può usare una volta sola.',
  ],
  golf: [
    'Scopo: liberare tutte e sette le colonne.',
    'Tocca l’ultima carta di una colonna se vale uno in più o uno in meno della carta accanto al mazzo. Va lì e diventa la nuova carta da abbinare.',
    'Semi e colori non contano, e l’Asso e il Re sono considerati vicini.',
    'Nessuna mossa? Tocca il mazzo coperto per una carta nuova. Il mazzo si può usare una volta sola.',
  ],
  yukon: [
    'Scopo: portare tutte le carte sulle quattro pile segnate con A, ogni seme in ordine dall’Asso al Re.',
    'Metti una carta su una di valore subito superiore e di colore diverso: un 6 rosso su un 7 nero.',
    'Qualsiasi carta scoperta si può spostare, insieme a tutte le carte che ha sopra, anche se non sono in ordine.',
    'In una colonna vuota può andare solo un Re, a meno che tu non scelga Qualsiasi carta nelle Impostazioni.',
    'Non c’è il mazzo: tutte le carte sono già sul tavolo.',
    'Tocca una carta per mandarla nel posto migliore, oppure trascinala.',
  ],
  mahjong: [
    'Scopo: togliere tutte le tessere.',
    'Tocca una tessera libera, poi un’altra tessera libera con la stessa figura, per toglierle entrambe.',
    'Una tessera è libera se non ha niente sopra e il lato sinistro o destro è aperto. Le tessere più scure non sono ancora libere.',
    'Bloccato? Premi Mescola per mischiare le tessere rimaste. La partita si può sempre finire.',
    'Annulla riporta indietro una coppia o una mescolata.',
  ],
  mines: [
    'Scopo: scavare tutte le caselle del campo che non nascondono una talpa.',
    'Tocca una casella per scavarla. La prima scavata è sempre sicura.',
    'Un numero dice quante talpe si nascondono nelle otto caselle intorno. Una casella senza numero non ne ha, quindi le caselle intorno si aprono da sole.',
    'Sei sicuro che c’è una talpa? Premi Bandierina sotto il campo e tocca la casella, oppure tieni premuta la casella. Premi Scava per tornare a scavare.',
    'Quando tutte le talpe di un numero hanno la bandierina, tocca il numero per scavare le altre caselle intorno.',
    'Se scovi una talpa la partita si ferma, ma Annulla torna indietro.',
    'Per un campo più piccolo o più grande, scegli Facile, Medio o Difficile in Impostazioni.',
  ],
  ...bookRules('it'),
};

const RO: RuleBook = {
  klondike: [
    'Scop: muți toate cărțile pe cele patru teancuri marcate cu A, fiecare culoare în ordine, de la As la Rege.',
    'În coloane, pune o carte peste una cu unu mai mare, alternând roșu și negru: un 6 roșu peste un 7 negru.',
    'Cărțile întoarse aflate în ordine se mută împreună. O carte cu fața în jos se întoarce când nu mai are nimic peste ea.',
    'Într-o coloană goală poate merge doar un Rege, dacă nu alegi Orice carte în Setări.',
    'Atinge teancul cu fața în jos ca să întorci cărți. Când se termină, atinge locul gol ca s-o iei de la capăt.',
    'Atinge o carte ca s-o muți în cel mai bun loc, sau trage-o.',
  ],
  spider: [
    'Scop: faci șiruri de la Rege la As, de aceeași culoare. Un șir complet pleacă singur de pe masă.',
    'Pune o carte peste una cu unu mai mare, de orice culoare.',
    'Cărțile în ordine și de aceeași culoare se mută împreună.',
    'Orice carte poate merge într-o coloană goală.',
    'Atinge teancul cu fața în jos ca să mai dai câte o carte pe fiecare coloană.',
    'Atinge o carte ca s-o muți în cel mai bun loc, sau trage-o.',
  ],
  freecell: [
    'Scop: muți toate cărțile pe cele patru teancuri marcate cu A, fiecare culoare în ordine, de la As la Rege.',
    'Toate cărțile sunt cu fața în sus. Pune o carte peste una cu unu mai mare, alternând roșu și negru.',
    'Cele patru locuri fără A sunt celule libere: fiecare ține o carte, ca să nu-ți stea în cale.',
    'Orice carte poate merge într-o coloană goală.',
    'Mai multe cărți se mută împreună doar dacă sunt destule celule libere și coloane goale ca să le muți pe rând.',
    'Atinge o carte ca s-o muți în cel mai bun loc, sau trage-o.',
  ],
  pyramid: [
    'Scop: desfaci piramida.',
    'Scoate două cărți care adunate fac 13: atinge una, apoi pe cealaltă. Regele (K) valorează 13, așa că pleacă singur.',
    'Asul valorează 1, Valetul (J) 11 și Dama (Q) 12.',
    'Poți folosi doar cărțile peste care nu stă nicio altă carte.',
    'Atinge teancul cu fața în jos ca să întorci o carte nouă, care poate face și ea pereche. Poți trece prin teanc de câte ori vrei.',
  ],
  tripeaks: [
    'Scop: golești toate cele trei vârfuri.',
    'Atinge o carte cu fața în sus care e cu unu mai mare sau mai mică decât cartea de lângă teanc. Ea trece acolo și devine cartea de potrivit.',
    'Culorile nu contează, iar Asul și Regele se socotesc vecini.',
    'Cărțile se întorc când nu mai au nimic peste ele.',
    'Nicio mutare? Atinge teancul cu fața în jos pentru o carte nouă. Teancul se poate folosi o singură dată.',
  ],
  golf: [
    'Scop: golești toate cele șapte coloane.',
    'Atinge ultima carte dintr-o coloană dacă e cu unu mai mare sau mai mică decât cartea de lângă teanc. Ea trece acolo și devine cartea de potrivit.',
    'Culorile nu contează, iar Asul și Regele se socotesc vecini.',
    'Nicio mutare? Atinge teancul cu fața în jos pentru o carte nouă. Teancul se poate folosi o singură dată.',
  ],
  yukon: [
    'Scop: muți toate cărțile pe cele patru teancuri marcate cu A, fiecare culoare în ordine, de la As la Rege.',
    'Pune o carte peste una cu unu mai mare, alternând roșu și negru: un 6 roșu peste un 7 negru.',
    'Orice carte cu fața în sus se poate muta, împreună cu toate cărțile de peste ea, chiar dacă nu sunt în ordine.',
    'Într-o coloană goală poate merge doar un Rege, dacă nu alegi Orice carte în Setări.',
    'Nu există teanc: toate cărțile sunt deja pe masă.',
    'Atinge o carte ca s-o muți în cel mai bun loc, sau trage-o.',
  ],
  mahjong: [
    'Scop: scoți toate piesele.',
    'Atinge o piesă liberă, apoi altă piesă liberă cu aceeași imagine, ca să le scoți pe amândouă.',
    'O piesă e liberă când nu are nimic deasupra și latura din stânga sau din dreapta e liberă. Piesele mai întunecate nu sunt încă libere.',
    'Te-ai blocat? Apasă Amestecă ca să amesteci piesele rămase. Jocul se poate termina întotdeauna.',
    'Anulează aduce înapoi o pereche sau o amestecare.',
  ],
  mines: [
    'Scop: sapi toate pătratele câmpului sub care nu e nicio cârtiță.',
    'Atinge un pătrat ca să-l sapi. Prima săpătură e întotdeauna sigură.',
    'Un număr arată câte cârtițe se ascund în cele opt pătrate din jur. Un pătrat fără număr nu are niciuna, așa că pătratele din jur se deschid singure.',
    'Ești sigur că e o cârtiță acolo? Apasă Steguleț sub câmp și atinge pătratul, sau ține degetul apăsat pe pătrat. Apasă Sapă ca să sapi din nou.',
    'Când toate cârtițele unui număr au steguleț, atinge numărul ca să sapi celelalte pătrate din jur.',
    'Dacă dezgropi o cârtiță jocul se oprește, dar Anulează te duce înapoi.',
    'Pentru un câmp mai mic sau mai mare, alege Ușor, Mediu sau Greu în Setări.',
  ],
  ...bookRules('ro'),
};

const FR: RuleBook = {
  klondike: [
    'But : amener toutes les cartes sur les quatre piles marquées A, chaque couleur dans l’ordre, de l’As au Roi.',
    'Dans les colonnes, posez une carte sur une carte de valeur juste supérieure et de l’autre couleur : un 6 rouge sur un 7 noir.',
    'Les cartes visibles qui se suivent se déplacent ensemble. Une carte face cachée se retourne dès que plus rien ne la recouvre.',
    'Seul un Roi peut aller dans une colonne vide, sauf si vous choisissez N’importe quelle carte dans les Réglages.',
    'Touchez la pioche face cachée pour retourner des cartes. Quand elle est vide, touchez son emplacement pour la reprendre.',
    'Touchez une carte pour l’envoyer au meilleur endroit, ou faites-la glisser.',
  ],
  spider: [
    'But : former des suites du Roi à l’As, d’une seule couleur. Une suite complète quitte la table toute seule.',
    'Posez une carte sur une carte de valeur juste supérieure, de n’importe quelle couleur.',
    'Les cartes qui se suivent et sont de la même couleur se déplacent ensemble.',
    'N’importe quelle carte peut aller dans une colonne vide.',
    'Touchez la pioche face cachée pour distribuer une carte de plus sur chaque colonne.',
    'Touchez une carte pour l’envoyer au meilleur endroit, ou faites-la glisser.',
  ],
  freecell: [
    'But : amener toutes les cartes sur les quatre piles marquées A, chaque couleur dans l’ordre, de l’As au Roi.',
    'Toutes les cartes sont visibles. Posez une carte sur une carte de valeur juste supérieure et de l’autre couleur.',
    'Les quatre emplacements sans A sont des cases libres : chacune garde une carte pour la mettre de côté.',
    'N’importe quelle carte peut aller dans une colonne vide.',
    'Plusieurs cartes ne se déplacent ensemble que s’il y a assez de cases libres et de colonnes vides pour les déplacer une par une.',
    'Touchez une carte pour l’envoyer au meilleur endroit, ou faites-la glisser.',
  ],
  pyramid: [
    'But : vider la pyramide.',
    'Retirez deux cartes dont le total fait 13 : touchez-en une, puis l’autre. Un Roi (K) vaut 13, il part donc tout seul.',
    'L’As vaut 1, le Valet (J) 11 et la Dame (Q) 12.',
    'Seules les cartes qui n’ont plus rien par-dessus peuvent être utilisées.',
    'Touchez la pioche face cachée pour retourner une nouvelle carte, qui peut aussi former une paire. Vous pouvez reprendre la pioche autant de fois que vous voulez.',
  ],
  tripeaks: [
    'But : dégager les trois sommets.',
    'Touchez une carte visible qui a une valeur de plus ou de moins que la carte à côté de la pioche. Elle va se poser là et devient la carte à suivre.',
    'Les couleurs ne comptent pas, et l’As et le Roi se suivent.',
    'Les cartes se retournent dès que plus rien ne les recouvre.',
    'Aucune carte à jouer ? Touchez la pioche face cachée pour une nouvelle carte. Vous ne pouvez la parcourir qu’une seule fois.',
  ],
  golf: [
    'But : vider les sept colonnes.',
    'Touchez la dernière carte d’une colonne si elle a une valeur de plus ou de moins que la carte à côté de la pioche. Elle va se poser là et devient la carte à suivre.',
    'Les couleurs ne comptent pas, et l’As et le Roi se suivent.',
    'Aucune carte à jouer ? Touchez la pioche face cachée pour une nouvelle carte. Vous ne pouvez la parcourir qu’une seule fois.',
  ],
  yukon: [
    'But : amener toutes les cartes sur les quatre piles marquées A, chaque couleur dans l’ordre, de l’As au Roi.',
    'Posez une carte sur une carte de valeur juste supérieure et de l’autre couleur : un 6 rouge sur un 7 noir.',
    'Toute carte visible peut être déplacée, avec toutes les cartes qui sont sur elle, même si elles ne se suivent pas.',
    'Seul un Roi peut aller dans une colonne vide, sauf si vous choisissez N’importe quelle carte dans les Réglages.',
    'Il n’y a pas de pioche : toutes les cartes sont déjà sur la table.',
    'Touchez une carte pour l’envoyer au meilleur endroit, ou faites-la glisser.',
  ],
  mahjong: [
    'But : retirer toutes les tuiles.',
    'Touchez une tuile libre, puis une autre tuile libre qui a la même image, pour retirer les deux.',
    'Une tuile est libre quand rien n’est posé dessus et que son côté gauche ou droit est dégagé. Les tuiles plus sombres ne sont pas encore libres.',
    'Bloqué ? Appuyez sur Mélanger pour mélanger les tuiles qui restent. La partie peut toujours être terminée.',
    'Annuler reprend une paire ou un mélange.',
  ],
  mines: [
    'But : creuser toutes les cases du terrain qui n’ont pas de taupe dessous.',
    'Touchez une case pour la creuser. Votre premier coup de pelle est toujours sans danger.',
    'Un chiffre indique combien de taupes se cachent dans les huit cases autour. Une case sans chiffre n’en a aucune, donc les cases autour s’ouvrent toutes seules.',
    'Sûr qu’il y a une taupe ? Appuyez sur Drapeau sous le terrain, puis touchez la case, ou laissez votre doigt appuyé sur la case. Appuyez sur Creuser pour recommencer à creuser.',
    'Quand toutes les taupes d’un chiffre ont un drapeau, touchez le chiffre pour creuser les autres cases autour.',
    'Si vous déterrez une taupe, la partie s’arrête, mais Annuler la reprend.',
    'Pour un terrain plus petit ou plus grand, choisissez Facile, Moyen ou Difficile dans les Réglages.',
  ],
  ...bookRules('fr'),
};

const BOOKS: Record<Language, RuleBook> = { en: EN, 'pt-BR': PT_BR, it: IT, ro: RO, fr: FR };

/** The short rules for `game` in the current language. */
export function rulesText(game: GameId): readonly string[] {
  return BOOKS[currentLanguage()][game];
}

/** Every language's rule book, for tests. */
export const RULE_BOOKS = BOOKS;
