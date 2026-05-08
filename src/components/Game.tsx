import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameState, Entity, Player, Enemy, Block } from '../types';
import { TILE_SIZE, COLORS, CANVAS_HEIGHT, CANVAS_WIDTH, GRAVITY, JUMP_FORCE, MOVE_SPEED, FRICTION } from '../constants';
import confetti from 'canvas-confetti';

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    player: {
      id: 'player',
      pos: { x: 50, y: 300 },
      vel: { x: 0, y: 0 },
      width: 32,
      height: 48,
      color: COLORS.player,
      type: 'player',
      isGrounded: false,
      facing: 'right',
      score: 0,
      lives: 3,
      isSuper: false,
      hasFire: false
    },
    enemies: [
      { id: 'enemy1', pos: { x: 400, y: 300 }, vel: { x: -2, y: 0 }, width: 32, height: 32, color: COLORS.enemy, type: 'enemy', enemyType: 'walker', isAlive: true, speed: -2 },
      { id: 'enemy2', pos: { x: 900, y: 300 }, vel: { x: -2, y: 0 }, width: 32, height: 32, color: COLORS.enemy, type: 'enemy', enemyType: 'walker', isAlive: true, speed: -2 },
      { id: 'flyer1', pos: { x: 1500, y: 150 }, vel: { x: -1.5, y: 0 }, width: 32, height: 24, color: '#FF5733', type: 'enemy', enemyType: 'flyer', isAlive: true, speed: -1.5, startY: 150 },
      { id: 'shooter1', pos: { x: 2000, y: 400 }, vel: { x: 0, y: 0 }, width: 40, height: 40, color: '#900C3F', type: 'enemy', enemyType: 'shooter', isAlive: true, speed: 0, lastShot: 0 },
      { id: 'enemy3', pos: { x: 2500, y: 300 }, vel: { x: -2, y: 0 }, width: 32, height: 32, color: COLORS.enemy, type: 'enemy', enemyType: 'walker', isAlive: true, speed: -2 },
    ],
    projectiles: [],
    powerups: [],
    blocks: [
      ...Array.from({ length: 150 }, (_, i) => ({
        id: `floor-${i}`,
        pos: { x: i * TILE_SIZE, y: CANVAS_HEIGHT - TILE_SIZE },
        vel: { x: 0, y: 0 },
        width: TILE_SIZE,
        height: TILE_SIZE,
        color: COLORS.grass,
        type: 'block' as const,
        blockType: 'solid' as const
      })),
      // Random gap in floor
      ...Array.from({ length: 5 }, (_, i) => ({
        id: `gap-${i}`,
        pos: { x: (40 + i) * TILE_SIZE, y: CANVAS_HEIGHT + 100 }, // Off screen floor
        vel: { x: 0, y: 0 },
        width: TILE_SIZE,
        height: TILE_SIZE,
        color: COLORS.grass,
        type: 'block' as const,
        blockType: 'solid' as const
      })),
      { id: 'b1', pos: { x: 300, y: 300 }, vel: { x: 0, y: 0 }, width: TILE_SIZE, height: TILE_SIZE, color: COLORS.brick, type: 'block', blockType: 'brick' },
      { id: 'b2', pos: { x: 340, y: 300 }, vel: { x: 0, y: 0 }, width: TILE_SIZE, height: TILE_SIZE, color: COLORS.question, type: 'block', blockType: 'question' },
      { id: 'b3', pos: { x: 380, y: 300 }, vel: { x: 0, y: 0 }, width: TILE_SIZE, height: TILE_SIZE, color: COLORS.brick, type: 'block', blockType: 'brick' },
      // Stairs
      { id: 's1', pos: { x: 1200, y: 360 }, vel: { x: 0, y: 0 }, width: TILE_SIZE, height: TILE_SIZE * 2, color: COLORS.grass, type: 'block', blockType: 'solid' },
      { id: 's2', pos: { x: 1240, y: 320 }, vel: { x: 0, y: 0 }, width: TILE_SIZE, height: TILE_SIZE * 3, color: COLORS.grass, type: 'block', blockType: 'solid' },
      { id: 's3', pos: { x: 1280, y: 280 }, vel: { x: 0, y: 0 }, width: TILE_SIZE, height: TILE_SIZE * 4, color: COLORS.grass, type: 'block', blockType: 'solid' },
      { id: 's4', pos: { x: 1320, y: 240 }, vel: { x: 0, y: 0 }, width: TILE_SIZE, height: TILE_SIZE * 5, color: COLORS.grass, type: 'block', blockType: 'solid' },
    ],
    coins: [
      { id: 'c1', pos: { x: 340, y: 260 }, vel: { x: 0, y: 0 }, width: 20, height: 20, color: COLORS.coin, type: 'coin', isCollected: false },
      { id: 'c2', pos: { x: 620, y: 180 }, vel: { x: 0, y: 0 }, width: 20, height: 20, color: COLORS.coin, type: 'coin', isCollected: false },
      { id: 'c3', pos: { x: 660, y: 180 }, vel: { x: 0, y: 0 }, width: 20, height: 20, color: COLORS.coin, type: 'coin', isCollected: false },
      { id: 'c4', pos: { x: 700, y: 180 }, vel: { x: 0, y: 0 }, width: 20, height: 20, color: COLORS.coin, type: 'coin', isCollected: false },
    ],
    cameraX: 0,
    levelWidth: 4000
  });

  const keys = useRef<{ [key: string]: boolean }>({});

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => keys.current[e.code] = true;
    const handleKeyUp = (e: KeyboardEvent) => keys.current[e.code] = false;
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const update = useCallback(() => {
    if (gameState.status !== 'PLAYING') return;

    setGameState(prev => {
      const next = { ...prev };
      const { player, blocks, enemies } = next;

      // Player Movement
      if (keys.current['ArrowLeft'] || keys.current['KeyA']) {
        player.vel.x = -MOVE_SPEED;
        player.facing = 'left';
      } else if (keys.current['ArrowRight'] || keys.current['KeyD']) {
        player.vel.x = MOVE_SPEED;
        player.facing = 'right';
      } else {
        player.vel.x *= FRICTION;
      }

      if ((keys.current['ArrowUp'] || keys.current['Space'] || keys.current['KeyW']) && player.isGrounded) {
        player.vel.y = JUMP_FORCE;
        player.isGrounded = false;
      }

      // Fireball shooting
      if (keys.current['KeyF'] && player.hasFire) {
        const now = Date.now();
        const fireballsCount = next.projectiles.filter(p => p.id.startsWith('fireball-')).length;
        if (fireballsCount < 2 && now - (player as any).lastFireTime > 300) {
          (player as any).lastFireTime = now;
          next.projectiles.push({
            id: `fireball-${now}`,
            pos: { x: player.pos.x + (player.facing === 'right' ? player.width : -10), y: player.pos.y + 10 },
            vel: { x: player.facing === 'right' ? 8 : -8, y: 4 },
            width: 12,
            height: 12,
            color: COLORS.fireball,
            type: 'coin', // reusable for collision logic
            damage: 1
          });
        }
      }

      // Gravity
      player.vel.y += GRAVITY;
      player.pos.x += player.vel.x;
      player.pos.y += player.vel.y;

      // Collision with Floor/Blocks
      player.isGrounded = false;
      blocks.forEach(block => {
        if (
          player.pos.x < block.pos.x + block.width &&
          player.pos.x + player.width > block.pos.x &&
          player.pos.y < block.pos.y + block.height &&
          player.pos.y + player.height > block.pos.y
        ) {
          // Resolve collision simple
          const overlapX = Math.min(player.pos.x + player.width - block.pos.x, block.pos.x + block.width - player.pos.x);
          const overlapY = Math.min(player.pos.y + player.height - block.pos.y, block.pos.y + block.height - player.pos.y);

          if (overlapX > overlapY) {
            if (player.vel.y > 0) { // Falling
              player.pos.y = block.pos.y - player.height;
              player.vel.y = 0;
              player.isGrounded = true;
            } else if (player.vel.y < 0) { // Jumping into
              player.pos.y = block.pos.y + block.height;
              player.vel.y = 0;
              if (block.blockType === 'question' && !block.isHit) {
                block.isHit = true;
                const type = Math.random() > 0.5 ? 'mushroom' : 'flower';
                next.powerups.push({
                  id: `pw-${Date.now()}`,
                  pos: { x: block.pos.x, y: block.pos.y - TILE_SIZE },
                  vel: { x: type === 'mushroom' ? 2 : 0, y: 0 },
                  width: TILE_SIZE,
                  height: TILE_SIZE,
                  color: type === 'mushroom' ? COLORS.mushroom : COLORS.flower,
                  type: 'powerup',
                  powerupType: type as any
                });
              }
            }
          } else {
            if (player.vel.x > 0) {
              player.pos.x = block.pos.x - player.width;
            } else {
              player.pos.x = block.pos.x + block.width;
            }
          }
        }
      });

      // Enemy logic
      enemies.forEach(enemy => {
        if (!enemy.isAlive) return;

        // Custom AI based on type
        if (enemy.enemyType === 'walker') {
          enemy.pos.x += enemy.speed;
        } else if (enemy.enemyType === 'flyer') {
          enemy.pos.x += enemy.speed;
          // Oscillate Y position
          const time = Date.now() / 500;
          enemy.pos.y = (enemy.startY || 150) + Math.sin(time) * 50;
        } else if (enemy.enemyType === 'shooter') {
          // SHOOTING LOGIC
          const now = Date.now();
          if (now - (enemy.lastShot || 0) > 2000) {
            enemy.lastShot = now;
            // Spawn projectile
            next.projectiles.push({
              id: `proj-${now}-${enemy.id}`,
              pos: { x: enemy.pos.x - 20, y: enemy.pos.y + 10 },
              vel: { x: -4, y: 0 },
              width: 12,
              height: 12,
              color: '#FFEA00',
              type: 'coin', // generic type for simplified collision
              damage: 1
            });
          }
        }
        
        // Player/Enemy Collision
        if (
          player.pos.x < enemy.pos.x + enemy.width &&
          player.pos.x + player.width > enemy.pos.x &&
          player.pos.y < enemy.pos.y + enemy.height &&
          player.pos.y + player.height > enemy.pos.y
        ) {
          if (player.vel.y > 0 && player.pos.y + player.height < enemy.pos.y + 20 && enemy.enemyType !== 'flyer') {
            // Jumped on enemy (flyers are too high/sharp maybe?)
            enemy.isAlive = false;
            player.vel.y = -10;
            player.score += 100;
          } else {
            // Hit by enemy
            if (player.hasFire) {
              player.hasFire = false;
            } else if (player.isSuper) {
              player.isSuper = false;
              player.height = 48;
              player.pos.y += 32;
            } else {
              next.status = 'GAME_OVER';
            }
            // Temporarily move enemy so we don't hit again immediately (simple invulnerability)
            enemy.pos.x += player.facing === 'right' ? -100 : 100;
          }
        }
      });

      // Projectile logic
      next.projectiles.forEach((proj, idx) => {
        proj.pos.x += proj.vel.x;
        proj.pos.y += proj.vel.y;

        if (proj.id.startsWith('fireball-')) {
          // Bounce
          if (proj.pos.y > CANVAS_HEIGHT - TILE_SIZE - proj.height) {
            proj.vel.y = -6;
          }
          // Collision with enemies
          enemies.forEach(enemy => {
            if (enemy.isAlive &&
              proj.pos.x < enemy.pos.x + enemy.width &&
              proj.pos.x + proj.width > enemy.pos.x &&
              proj.pos.y < enemy.pos.y + enemy.height &&
              proj.pos.y + proj.height > enemy.pos.y
            ) {
              enemy.isAlive = false;
              proj.isCollected = true; // mark for removal
            }
          });
        } else {
          // Collision with player
          if (
            player.pos.x < proj.pos.x + proj.width &&
            player.pos.x + player.width > proj.pos.x &&
            player.pos.y < proj.pos.y + proj.height &&
            player.pos.y + player.height > proj.pos.y
          ) {
            if (player.hasFire) {
              player.hasFire = false;
            } else if (player.isSuper) {
              player.isSuper = false;
              player.height = 48;
              player.pos.y += 32;
            } else {
              next.status = 'GAME_OVER';
            }
            proj.isCollected = true;
          }
        }
      });
      // Remove handled projectiles
      next.projectiles = next.projectiles.filter(p => p.pos.x > next.cameraX - 100 && p.pos.x < next.cameraX + CANVAS_WIDTH + 100 && !p.isCollected);

      // Powerup logic
      next.powerups.forEach(pw => {
        if (pw.powerupType === 'mushroom') {
          pw.vel.y += GRAVITY;
          pw.pos.x += pw.vel.x;
          pw.pos.y += pw.vel.y;

          // Simple floor collision for mushroom
          if (pw.pos.y > CANVAS_HEIGHT - TILE_SIZE - pw.height) {
            pw.pos.y = CANVAS_HEIGHT - TILE_SIZE - pw.height;
            pw.vel.y = 0;
          }
        }

        if (
          player.pos.x < pw.pos.x + pw.width &&
          player.pos.x + player.width > pw.pos.x &&
          player.pos.y < pw.pos.y + pw.height &&
          player.pos.y + player.height > pw.pos.y
        ) {
          if (pw.powerupType === 'mushroom') {
            if (!player.isSuper) {
              player.isSuper = true;
              player.height = 80;
              player.pos.y -= 32;
            }
          } else if (pw.powerupType === 'flower') {
            player.hasFire = true;
            player.isSuper = true; // flower also makes you big
            if (player.height < 80) {
              player.height = 80;
              player.pos.y -= 32;
            }
          }
          player.score += 1000;
          pw.isCollected = true;
        }
      });
      next.powerups = next.powerups.filter(pw => !pw.isCollected);

      // Coin collection
      next.coins = next.coins.filter(coin => {
        if (!coin.isCollected && 
          player.pos.x < coin.pos.x + coin.width &&
          player.pos.x + player.width > coin.pos.x &&
          player.pos.y < coin.pos.y + coin.height &&
          player.pos.y + player.height > coin.pos.y
        ) {
          player.score += 50;
          return false;
        }
        return true;
      });

      // Camera
      next.cameraX = Math.max(0, player.pos.x - CANVAS_WIDTH / 3);

      // Level Win
      if (player.pos.x > next.levelWidth - 100) {
        next.status = 'WON';
        confetti();
      }

      // Falling off
      if (player.pos.y > CANVAS_HEIGHT) {
        next.status = 'GAME_OVER';
      }

      return next;
    });
  }, [gameState.status]);

  useEffect(() => {
    let animationId: number;
    const loop = () => {
      update();
      animationId = requestAnimationFrame(loop);
    };
    animationId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationId);
  }, [update]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Drawing
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    // Minimalist Gradient Sky
    const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    gradient.addColorStop(0, '#5C94FC');
    gradient.addColorStop(1, '#8AB8FE');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.save();
    ctx.translate(-gameState.cameraX, 0);

    // Draw Background Elements (Clean Clouds)
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    [
      {x: 100, y: 50, w: 120}, {x: 400, y: 80, w: 90}, {x: 800, y: 60, w: 150}, {x: 1200, y: 90, w: 100}, {x: 1600, y: 40, w: 130}
    ].forEach(cloud => {
      const cx = cloud.x - gameState.cameraX * 0.2; // Parallax
      ctx.beginPath();
      ctx.roundRect(cx, cloud.y, cloud.w, 30, 15);
      ctx.fill();
    });

    // Draw Blocks (Minimalist with shadow borders)
    gameState.blocks.forEach(block => {
      if (block.pos.x - gameState.cameraX < -100 || block.pos.x - gameState.cameraX > CANVAS_WIDTH + 100) return;

      // Drop Shadow/Border Effect from design
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(block.pos.x + 4, block.pos.y + 4, block.width, block.height);

      ctx.fillStyle = block.color;
      ctx.fillRect(block.pos.x, block.pos.y, block.width, block.height);
      
      // Bottom/Right Borders (Shadows)
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(block.pos.x, block.pos.y + block.height);
      ctx.lineTo(block.pos.x + block.width, block.pos.y + block.height);
      ctx.lineTo(block.pos.x + block.width, block.pos.y);
      ctx.stroke();

      if (block.id.startsWith('floor')) {
        // Ground Pattern
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        for (let x = 4; x < block.width; x += 12) {
          for (let y = 4; y < block.height; y += 12) {
            ctx.beginPath();
            ctx.arc(block.pos.x + x, block.pos.y + y, 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (block.blockType === 'brick') {
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 1;
        ctx.strokeRect(block.pos.x + 2, block.pos.y + 2, block.width - 4, block.height - 4);
      } else if (block.blockType === 'question') {
        ctx.fillStyle = 'rgba(200, 76, 12, 0.8)';
        ctx.font = 'bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('?', block.pos.x + block.width/2, block.pos.y + block.height/2 + 10);
      }
    });

    // Draw Powerups
    gameState.powerups.forEach(pw => {
      ctx.fillStyle = pw.color;
      if (pw.powerupType === 'mushroom') {
        ctx.beginPath();
        ctx.roundRect(pw.pos.x, pw.pos.y, pw.width, pw.height, 15);
        ctx.fill();
        ctx.fillStyle = '#fff';
        [ {x: 8, y: 8}, {x: 25, y: 15}, {x: 12, y: 25} ].forEach(dot => {
          ctx.beginPath();
          ctx.arc(pw.pos.x + dot.x, pw.pos.y + dot.y, 4, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        // Flower
        ctx.beginPath();
        ctx.arc(pw.pos.x + pw.width/2, pw.pos.y + pw.height/2, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(pw.pos.x + pw.width/2, pw.pos.y + pw.height/2, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'green';
        ctx.fillRect(pw.pos.x + pw.width/2 - 2, pw.pos.y + pw.height/2, 4, 20);
      }
    });

    // Draw Coins
    gameState.coins.forEach(coin => {
      ctx.fillStyle = COLORS.coin;
      ctx.beginPath();
      ctx.arc(coin.pos.x + coin.width/2, coin.pos.y + coin.height/2, coin.width/2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Draw Projectiles
    gameState.projectiles.forEach(proj => {
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.arc(proj.pos.x + proj.width/2, proj.pos.y + proj.height/2, proj.width/2, 0, Math.PI * 2);
      ctx.fill();
      // Glow
      ctx.shadowBlur = 10;
      ctx.shadowColor = proj.color;
      ctx.stroke();
      ctx.shadowBlur = 0;
    });

    // Draw Enemies
    gameState.enemies.forEach(enemy => {
      if (!enemy.isAlive) return;
      ctx.fillStyle = enemy.color;
      
      if (enemy.enemyType === 'flyer') {
        // Wings
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        const wingY = Math.sin(Date.now() / 100) * 10;
        ctx.ellipse(enemy.pos.x + 5, enemy.pos.y + wingY, 15, 8, 0, 0, Math.PI * 2);
        ctx.ellipse(enemy.pos.x + 25, enemy.pos.y + wingY, 15, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = enemy.color;
      }

      ctx.beginPath();
      ctx.roundRect(enemy.pos.x, enemy.pos.y, enemy.width, enemy.height, 8);
      ctx.fill();

      if (enemy.enemyType === 'shooter') {
        // Cannon like feature
        ctx.fillStyle = 'black';
        ctx.fillRect(enemy.pos.x - 5, enemy.pos.y + 10, 10, 15);
      }

      // Grumpy Face
      ctx.fillStyle = '#fff';
      ctx.fillRect(enemy.pos.x + 6, enemy.pos.y + 10, 6, 6);
      ctx.fillRect(enemy.pos.x + 20, enemy.pos.y + 10, 6, 6);
      ctx.fillStyle = '#000';
      ctx.fillRect(enemy.pos.x + 8, enemy.pos.y + 12, 2, 2);
      ctx.fillRect(enemy.pos.x + 22, enemy.pos.y + 12, 2, 2);
    });

    // Draw Player
    ctx.fillStyle = gameState.player.hasFire ? '#fff' : gameState.player.color;
    ctx.beginPath();
    ctx.roundRect(gameState.player.pos.x, gameState.player.pos.y, gameState.player.width, gameState.player.height, 4);
    ctx.fill();
    // Overalls
    ctx.fillStyle = gameState.player.hasFire ? '#dc2626' : '#1d4ed8';
    const overallHeight = gameState.player.isSuper ? 30 : 18;
    const overallY = gameState.player.isSuper ? 50 : 30;
    ctx.fillRect(gameState.player.pos.x, gameState.player.pos.y + overallY, gameState.player.width, overallHeight);
    // Face
    ctx.fillStyle = '#ffccaa';
     ctx.fillRect(gameState.player.pos.x + (gameState.player.facing === 'right' ? 20 : 0), gameState.player.pos.y + 10, 12, 12);

    ctx.restore();

    if (gameState.status === 'START') {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = '900 48px Arial';
      ctx.fillText('SUPER WEB BROS', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40);
      ctx.font = 'bold 18px Arial';
      ctx.fillText('CLICK OR PRESS SPACE TO START', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 20);
    }

    if (gameState.status === 'GAME_OVER') {
      ctx.fillStyle = 'rgba(255,0,0,0.5)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = '40px Arial';
      ctx.fillText('GAME OVER', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
      ctx.font = '20px Arial';
      ctx.fillText('Click to Try Again', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 50);
    }

    if (gameState.status === 'WON') {
      ctx.fillStyle = 'rgba(0,255,0,0.5)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = '40px Arial';
      ctx.fillText('YOU WON!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
      ctx.font = '20px Arial';
      ctx.fillText('Click to Play Again', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 50);
    }

  }, [gameState]);

  const handleCanvasClick = () => {
    if (gameState.status === 'START' || gameState.status === 'GAME_OVER' || gameState.status === 'WON') {
      setGameState(prev => ({
        ...prev,
        status: 'PLAYING',
        player: { ...prev.player, pos: { x: 50, y: 300 }, vel: { x: 0, y: 0 }, score: 0 },
        enemies: prev.enemies.map(e => ({ ...e, pos: { x: e.pos.x, y: e.startY || 300 }, isAlive: true, lastShot: 0 })),
        projectiles: [],
        cameraX: 0
      }));
    }
  };

  const moveLeft = () => keys.current['ArrowLeft'] = true;
  const moveRight = () => keys.current['ArrowRight'] = true;
  const stopLeft = () => keys.current['ArrowLeft'] = false;
  const stopRight = () => keys.current['ArrowRight'] = false;
  const shoot = () => {
    if (gameState.player.hasFire && gameState.status === 'PLAYING') {
      keys.current['KeyF'] = true;
      setTimeout(() => keys.current['KeyF'] = false, 100);
    }
  };
  const jump = () => {
    if (gameState.player.isGrounded && gameState.status === 'PLAYING') {
      keys.current['ArrowUp'] = true;
      setTimeout(() => keys.current['ArrowUp'] = false, 100);
    }
  };

  return (
    <div className="relative w-full h-screen bg-[#5C94FC] flex flex-col font-sans overflow-hidden">
      {/* HUD / Header */}
      <div className="flex justify-between items-start p-6 md:p-8 text-white z-20">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] md:text-xs font-bold tracking-widest opacity-80 uppercase">Character</span>
          <div className="flex items-center gap-3 bg-black/20 backdrop-blur-md px-3 py-1.5 md:px-4 md:py-2 rounded-xl border border-white/20">
            <div className="w-6 h-6 md:w-8 md:h-8 bg-red-600 rounded-full border-2 border-white"></div>
            <span className="text-lg md:text-2xl font-black">MARIO</span>
            <span className="ml-2 md:ml-4 text-sm md:text-xl font-bold text-yellow-400">x 03</span>
          </div>
        </div>
        
        <div className="flex gap-4 md:gap-12">
          <div className="flex flex-col items-center">
            <span className="text-[10px] md:text-xs font-bold tracking-widest opacity-80 uppercase">World</span>
            <span className="text-xl md:text-3xl font-black italic">1-1</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-[10px] md:text-xs font-bold tracking-widest opacity-80 uppercase">Score</span>
            <span className="text-xl md:text-3xl font-black tracking-tighter">
              {gameState.player.score.toString().padStart(6, '0')}
            </span>
          </div>
          <div className="hidden sm:flex flex-col items-center">
            <span className="text-[10px] md:text-xs font-bold tracking-widest opacity-80 uppercase">Time</span>
            <span className="text-xl md:text-3xl font-black text-red-100">384</span>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center relative p-4">
        <div className="relative bg-black/10 rounded-2xl shadow-inner overflow-hidden border border-white/10 group">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onClick={handleCanvasClick}
            className="cursor-pointer max-w-full h-auto"
            style={{ imageRendering: 'pixelated' }}
          />

          {/* Desktop Overlay Hints */}
          <div className="absolute top-4 right-4 pointer-events-none opacity-0 group-hover:opacity-40 transition-opacity hidden md:block">
             <span className="text-xs text-white bg-black/40 px-2 py-1 rounded">ARROWS to Move</span>
          </div>
        </div>

        {/* On-Screen Controls (iOS/Android Overlay) */}
        <div className="absolute inset-0 pointer-events-none flex justify-between items-end p-8 md:p-12 mb-4 md:mb-0">
          {/* D-Pad */}
          <div className="w-32 h-32 md:w-48 md:h-48 bg-black/10 backdrop-blur-sm rounded-full relative pointer-events-auto border-2 border-white/10 flex items-center justify-center">
            <div className="absolute inset-0 flex items-center justify-center opacity-40">
              <div className="w-8 h-24 md:w-12 md:h-36 bg-white/20 rounded-lg"></div>
              <div className="h-8 w-24 md:h-12 md:w-36 bg-white/20 absolute rounded-lg"></div>
            </div>
            
            {/* Functional invisible regions */}
            <div className="relative w-full h-full">
               <button 
                onPointerDown={moveLeft} onPointerUp={stopLeft} onPointerLeave={stopLeft}
                className="absolute left-0 top-1/4 bottom-1/4 w-1/3 flex items-center justify-center active:scale-95 transition-transform"
               >
                 <span className="text-white text-xl md:text-3xl opacity-60">←</span>
               </button>
               <button 
                onPointerDown={moveRight} onPointerUp={stopRight} onPointerLeave={stopRight}
                className="absolute right-0 top-1/4 bottom-1/4 w-1/3 flex items-center justify-center active:scale-95 transition-transform"
               >
                 <span className="text-white text-xl md:text-3xl opacity-60">→</span>
               </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4 md:gap-6 pointer-events-auto items-end">
            <button 
              onPointerDown={shoot}
              className={`w-16 h-16 md:w-24 md:h-24 rounded-full border-2 md:border-4 flex items-center justify-center active:scale-90 transition-transform ${gameState.player.hasFire ? 'bg-orange-500/60 border-white/50' : 'bg-red-600/30 border-white/20'}`}
            >
              <span className={`text-xl md:text-3xl font-black italic ${gameState.player.hasFire ? 'text-white' : 'text-white/40'}`}>B</span>
            </button>
            <button 
              onPointerDown={jump}
              className="w-16 h-16 md:w-24 md:h-24 bg-red-600/60 backdrop-blur-sm rounded-full border-2 md:border-4 border-white/50 flex items-center justify-center mb-10 md:mb-12 active:scale-90 transition-transform"
            >
              <span className="text-xl md:text-3xl font-black text-white italic">A</span>
            </button>
          </div>
        </div>
      </div>
      
      {/* Mobile Bottom Indicator */}
      <div className="w-full flex justify-center pb-4 z-30 opacity-40">
        <div className="w-24 md:w-32 h-1.5 bg-white/30 rounded-full"></div>
      </div>
    </div>
  );
}
