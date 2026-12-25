// How the computer cars behave on each setting.
// pace: top speed multiplier. cornerGrip: how fast they dare to corner.
// catchUp / easeOff: how much they speed up behind the player and slow down in front.
// look: how early they notice danger, in seconds. boost: meter filled per second.
// itemDelay: longest wait before using a power-up, in seconds.
export const DIFFICULTIES = {
  easy: { label: 'Easy', pace: 0.75, cornerGrip: 11.5, catchUp: 0.02, easeOff: 0.18, look: 0.55, boost: 0, itemDelay: 9, aim: 1.4 },
  normal: { label: 'Normal', pace: 0.89, cornerGrip: 19, catchUp: 0.04, easeOff: 0.08, look: 0.85, boost: 0.03, itemDelay: 5, aim: 2.6 },
  hard: { label: 'Hard', pace: 0.955, cornerGrip: 24, catchUp: 0.05, easeOff: 0.04, look: 1.1, boost: 0.035, itemDelay: 2.5, aim: 4 },
};

export const LINEUP = [
  { name: 'Biscuit', color: '#2f6fd0', model: 'dart' },
  { name: 'Noodle', color: '#f4b81c', model: 'pepper' },
  { name: 'Captain Crayon', color: '#2fa35b', model: 'boulder' },
  { name: 'Wobbles', color: '#8a4fc4', model: 'windup' },
  { name: 'Pip', color: '#19b3b8', model: 'pepper' },
];
export const PLAYER = { name: 'You', color: '#e4362e' };
