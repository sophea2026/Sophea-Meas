export type GameStatus = "START" | "PLAYING" | "GAME_OVER" | "WON";

export interface Vector {
  x: number;
  y: number;
}

export interface Entity {
  id: string;
  pos: Vector;
  vel: Vector;
  width: number;
  height: number;
  color: string;
  type: "player" | "enemy" | "block" | "coin" | "flag" | "powerup";
  isCollected?: boolean;
  powerupType?: "mushroom" | "flower";
}

export interface Player extends Entity {
  type: "player";
  isGrounded: boolean;
  facing: "left" | "right";
  score: number;
  lives: number;
  isSuper: boolean;
  hasFire: boolean;
}

export interface Enemy extends Entity {
  type: "enemy";
  enemyType: "walker" | "flyer" | "shooter";
  isAlive: boolean;
  speed: number;
  startY?: number; 
  lastShot?: number;
}

export interface Projectile extends Entity {
  damage: number;
}

export interface Block extends Entity {
  type: "block";
  blockType: "brick" | "question" | "solid";
  isHit?: boolean;
}

export interface GameState {
  player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  blocks: Block[];
  powerups: Entity[];
  coins: Entity[];
  status: GameStatus;
  cameraX: number;
  levelWidth: number;
}
