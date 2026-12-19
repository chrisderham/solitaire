// Corn Maze's pictures: the hen and a fox seen from the side and facing right (the view flips them to
// face left), and the red chilli. The animals are drawn on a 20 x 20 grid centred on 0, the chilli on a
// 20 x 20 grid from 0. Each is the inside of an <svg>, so the maze and the game picker can both use them.

/**
 * A white hen with a red comb. Her feathers carry the classes corn-feather and corn-wing, so the
 * stylesheet can turn her red-hot after a chilli.
 */
export const HEN_ART =
  '<path d="M-1.5 5.5v3.6M1.6 5.5v3.6M-1.5 9.1h-1.7M1.6 9.1h1.7" fill="none" stroke="#e39a1e" stroke-width="1.1" stroke-linecap="round"/>' +
  '<path class="corn-feather" d="M-5 1Q-9.6-1-8.6-6.6Q-6.6-3.6-4-2.6Z" fill="#fffdf6" stroke="#3a3127" stroke-width=".7" stroke-linejoin="round"/>' +
  '<ellipse class="corn-feather" cx="-.5" cy="1.6" rx="6.6" ry="5" fill="#fffdf6" stroke="#3a3127" stroke-width=".7"/>' +
  '<path class="corn-wing" d="M-3.6.4Q0-1.2 2.6 1.4Q0 5-3.6 3Z" fill="#ece3cf" stroke="#3a3127" stroke-width=".5"/>' +
  '<circle class="corn-feather" cx="4.6" cy="-4" r="3.2" fill="#fffdf6" stroke="#3a3127" stroke-width=".7"/>' +
  '<path d="M2.6-6.6Q3-9 4.2-7.6Q4.8-9.6 5.9-7.6Q7-8.6 6.9-6.4Z" fill="#e0372b" stroke="#3a3127" stroke-width=".5" stroke-linejoin="round"/>' +
  '<path d="M7.5-4.6 10-3.6 7.5-2.8Z" fill="#f2a516" stroke="#3a3127" stroke-width=".5" stroke-linejoin="round"/>' +
  '<ellipse cx="7.1" cy="-1.7" rx=".8" ry="1.2" fill="#e0372b"/>' +
  '<circle cx="5.6" cy="-4.6" r=".75" fill="#1d1a16"/>';

/** A red fox with a white-tipped brush. */
export const FOX_ART =
  '<path d="M-4.5 1Q-9 1.5-10-3Q-9.5-6-7-5Q-7.5-1.5-4-1.5Z" fill="#e2702a" stroke="#4a2a14" stroke-width=".6" stroke-linejoin="round"/>' +
  '<path d="M-9.9-2.6Q-9.6-5.8-7.1-5Q-8.6-3.8-8.3-2Z" fill="#fff7ea"/>' +
  '<path d="M-3 4v4.6M2.6 4v4.6" stroke="#3a2214" stroke-width="1.5" stroke-linecap="round"/>' +
  '<ellipse cx="-.5" cy="1.5" rx="5.6" ry="3.6" fill="#e2702a" stroke="#4a2a14" stroke-width=".6"/>' +
  '<path d="M2.5-.5Q5 1 3.8 4Q2 3.5 1.8 1Z" fill="#fff7ea"/>' +
  '<path d="M2-3.5Q3-6.5 6-5L10-1.6Q8.5 0 6-.6Q3 0 2-3.5Z" fill="#e2702a" stroke="#4a2a14" stroke-width=".6" stroke-linejoin="round"/>' +
  '<path d="M3-5 3.6-9 5.6-5.6Z" fill="#e2702a" stroke="#4a2a14" stroke-width=".6" stroke-linejoin="round"/>' +
  '<path d="M3.4-6 3.7-8 4.6-6.3Z" fill="#3a2214"/>' +
  '<path d="M6-.6Q8.5 0 10-1.6Q8-1.4 6-2.2Z" fill="#fff7ea"/>' +
  '<circle cx="9.9" cy="-1.7" r=".75" fill="#1d1a16"/>' +
  '<ellipse cx="5.6" cy="-3.6" rx=".7" ry=".55" fill="#1d1a16"/>';

/** A curved red chilli with a green stalk. */
export const CHILLI_ART =
  '<path d="M5.6 6.4Q3.6 12.6 8.8 16.4Q13 19 17.2 17.6Q11.8 15.2 10.8 9.6Q10.4 6.6 8.6 5.6Z" fill="#e0372b" stroke="#8e1b12" stroke-width="1" stroke-linejoin="round"/>' +
  '<path d="M7.2 9.2Q7.2 12.4 9.6 14.4" fill="none" stroke="#ff9d8c" stroke-width="1.1" stroke-linecap="round"/>' +
  '<path d="M5.2 6.8Q6.6 4.4 9.2 5.4Q8.6 7.2 5.2 6.8Z" fill="#4e8a35" stroke="#2c5a20" stroke-width=".8" stroke-linejoin="round"/>' +
  '<path d="M7.4 5.2Q7.4 2.6 9.8 1.8" fill="none" stroke="#2c5a20" stroke-width="1.3" stroke-linecap="round"/>';
