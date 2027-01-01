export const KNIGHT = 0, ARCHER = 1, MAGE = 2, CLERIC = 3, ROGUE = 4;
export const HERO_COUNT = 5;

export type Attack = 'melee' | 'shot' | 'blast' | 'heal';

export interface HeroDef {
  name: string;
  hp: number;
  speed: number; // px/s
  range: number; // px
  damage: number; // healing amount for 'heal'
  cooldown: number; // s
  armor: number; // fraction of damage ignored
  attack: Attack;
  splash: number; // px, 'blast' only
  weight: number; // spawn share
}

// Abilities live here, not on a faction, so a raised hero keeps exactly what it had in life.
export const HEROES: readonly HeroDef[] = [
  { name: 'Knight', hp: 90, speed: 46, range: 20, damage: 10, cooldown: 0.9, armor: 0.4, attack: 'melee', splash: 0, weight: 40 },
  { name: 'Archer', hp: 40, speed: 50, range: 190, damage: 9, cooldown: 1.4, armor: 0, attack: 'shot', splash: 0, weight: 22 },
  { name: 'Mage', hp: 36, speed: 42, range: 150, damage: 12, cooldown: 2.6, armor: 0, attack: 'blast', splash: 42, weight: 10 },
  { name: 'Cleric', hp: 50, speed: 46, range: 110, damage: 16, cooldown: 1.6, armor: 0.1, attack: 'heal', splash: 0, weight: 10 },
  { name: 'Rogue', hp: 45, speed: 82, range: 18, damage: 13, cooldown: 0.55, armor: 0, attack: 'melee', splash: 0, weight: 18 },
];
