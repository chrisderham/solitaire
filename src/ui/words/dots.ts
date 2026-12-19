// Dots and Boxes' words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface DotsWords extends GameWords {
  /** Shown when the game ends level. */
  draw: string;
  /** The player's label in the score beside the field, e.g. "You" (shown as "You 3"). */
  you: string;
  /** The computer's label in the score, e.g. "Computer" (shown as "Computer 2"). */
  computer: string;
  yourTurn: string;
  yourTurnAgain: string;
  thinking: string;
  youWon: string;
  computerWon: string;
  /** The status line when the game ends level. */
  drawStatus: string;
  /** The field's name for screen readers. */
  board: string;
}

export const DOTS_WORDS: Record<Language, DotsWords> = {
  en: {
    name: 'Dots and Boxes',
    about: 'Take turns adding fence rails. Close a pen to claim it and go again.',
    rules: [
      'You and the computer take turns. You go first.',
      'Tap between two posts to add a fence rail.',
      'Add the fourth side of a pen to claim it. Then you go again.',
      'Be careful about adding a third side: it lets the other player close the pen.',
      'When every rail is in place, whoever has more pens wins.',
      'Made a mistake? Tap Undo. It takes back your rail and the computer’s reply.',
      'The levels change the size of the field and how clever the computer is.',
    ],
    levels: { easy: 'Easy: 3 × 3 pens', medium: 'Medium: 4 × 4 pens', hard: 'Hard: 5 × 5 pens' },
    deadEnd: 'The computer won this time.',
    draw: 'It’s a draw: the same number of pens.',
    you: 'You',
    computer: 'Computer',
    yourTurn: 'Your turn',
    yourTurnAgain: 'Your turn again',
    thinking: 'The computer is thinking…',
    youWon: 'You won!',
    computerWon: 'The computer won',
    drawStatus: 'A draw',
    board: 'Fence field',
  },
  'pt-BR': {
    name: 'Pontinhos',
    about: 'Cada um põe uma tábua na cerca. Feche um curral para ficar com ele e jogar de novo.',
    rules: [
      'Você e o computador jogam um de cada vez. Você começa.',
      'Toque entre dois postes para pôr uma tábua na cerca.',
      'Quem põe o quarto lado de um curral fica com ele e joga de novo.',
      'Cuidado ao pôr o terceiro lado: o outro jogador pode fechar o curral.',
      'Quando todas as tábuas estiverem no lugar, ganha quem tiver mais currais.',
      'Errou? Toque em Desfazer. Ele desfaz a sua tábua e a resposta do computador.',
      'Os níveis mudam o tamanho do campo e a esperteza do computador.',
    ],
    levels: { easy: 'Fácil: 3 × 3 currais', medium: 'Médio: 4 × 4 currais', hard: 'Difícil: 5 × 5 currais' },
    deadEnd: 'O computador ganhou desta vez.',
    draw: 'Empate: o mesmo número de currais.',
    you: 'Você',
    computer: 'Computador',
    yourTurn: 'Sua vez',
    yourTurnAgain: 'Sua vez de novo',
    thinking: 'O computador está pensando…',
    youWon: 'Você ganhou!',
    computerWon: 'O computador ganhou',
    drawStatus: 'Empate',
    board: 'Campo de cercas',
  },
  it: {
    name: 'Punti e Quadrati',
    about: 'A turno, aggiungete assi alla recinzione. Chiudi un recinto per conquistarlo e gioca ancora.',
    rules: [
      'Tu e il computer giocate a turno. Cominci tu.',
      'Tocca tra due paletti per aggiungere un’asse alla recinzione.',
      'Chi aggiunge il quarto lato di un recinto lo conquista e gioca ancora.',
      'Attenzione a mettere il terzo lato: l’altro giocatore può chiudere il recinto.',
      'Quando tutte le assi sono al loro posto, vince chi ha più recinti.',
      'Hai sbagliato? Tocca Annulla. Toglie la tua asse e la risposta del computer.',
      'I livelli cambiano la grandezza del campo e l’abilità del computer.',
    ],
    levels: { easy: 'Facile: 3 × 3 recinti', medium: 'Medio: 4 × 4 recinti', hard: 'Difficile: 5 × 5 recinti' },
    deadEnd: 'Questa volta ha vinto il computer.',
    draw: 'Pareggio: lo stesso numero di recinti.',
    you: 'Tu',
    computer: 'Computer',
    yourTurn: 'Tocca a te',
    yourTurnAgain: 'Tocca ancora a te',
    thinking: 'Il computer sta pensando…',
    youWon: 'Hai vinto!',
    computerWon: 'Ha vinto il computer',
    drawStatus: 'Pareggio',
    board: 'Campo di recinzioni',
  },
  ro: {
    name: 'Puncte și Pătrate',
    about: 'Pe rând, puneți scânduri în gard. Închide un țarc ca să-l câștigi și mută din nou.',
    rules: [
      'Tu și calculatorul mutați pe rând. Începi tu.',
      'Atinge între doi stâlpi ca să pui o scândură în gard.',
      'Cine pune a patra latură a unui țarc îl câștigă și mută din nou.',
      'Ai grijă când pui a treia latură: celălalt jucător poate închide țarcul.',
      'Când toate scândurile sunt la locul lor, câștigă cine are mai multe țarcuri.',
      'Ai greșit? Atinge Anulează. Îți scoate scândura și răspunsul calculatorului.',
      'Nivelurile schimbă mărimea câmpului și cât de isteț este calculatorul.',
    ],
    levels: { easy: 'Ușor: 3 × 3 țarcuri', medium: 'Mediu: 4 × 4 țarcuri', hard: 'Greu: 5 × 5 țarcuri' },
    deadEnd: 'De data asta a câștigat calculatorul.',
    draw: 'Egalitate: același număr de țarcuri.',
    you: 'Tu',
    computer: 'Calculator',
    yourTurn: 'Rândul tău',
    yourTurnAgain: 'Din nou rândul tău',
    thinking: 'Calculatorul se gândește…',
    youWon: 'Ai câștigat!',
    computerWon: 'Calculatorul a câștigat',
    drawStatus: 'Egalitate',
    board: 'Câmp cu gard',
  },
  fr: {
    name: 'Pipopipette',
    about: 'À tour de rôle, ajoutez des barreaux à la clôture. Fermez un enclos pour le gagner et rejouez.',
    rules: [
      'Vous et l’ordinateur jouez chacun votre tour. Vous commencez.',
      'Touchez entre deux piquets pour ajouter un barreau à la clôture.',
      'Celui qui ajoute le quatrième côté d’un enclos le gagne et rejoue.',
      'Attention au troisième côté : l’autre joueur peut alors fermer l’enclos.',
      'Quand tous les barreaux sont posés, celui qui a le plus d’enclos gagne.',
      'Une erreur ? Touchez Annuler. Cela retire votre barreau et la réponse de l’ordinateur.',
      'Les niveaux changent la taille du terrain et l’habileté de l’ordinateur.',
    ],
    levels: { easy: 'Facile : 3 × 3 enclos', medium: 'Moyen : 4 × 4 enclos', hard: 'Difficile : 5 × 5 enclos' },
    deadEnd: 'L’ordinateur a gagné cette fois.',
    draw: 'Égalité : le même nombre d’enclos.',
    you: 'Vous',
    computer: 'Ordinateur',
    yourTurn: 'À vous',
    yourTurnAgain: 'À vous encore',
    thinking: 'L’ordinateur réfléchit…',
    youWon: 'Vous avez gagné !',
    computerWon: 'L’ordinateur a gagné',
    drawStatus: 'Égalité',
    board: 'Terrain clôturé',
  },
};
