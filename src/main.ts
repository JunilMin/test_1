import Phaser from 'phaser'
import './style.css'

const WORLD_WIDTH = 4600
const FLOOR_Y = 650

class ExitCarrierScene extends Phaser.Scene {
  private player!: Phaser.Physics.Matter.Sprite
  private door!: Phaser.Physics.Matter.Sprite
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private jumpKey!: Phaser.Input.Keyboard.Key
  private useKey!: Phaser.Input.Keyboard.Key
  private anchorKey!: Phaser.Input.Keyboard.Key
  private restartKey!: Phaser.Input.Keyboard.Key
  private carrying = false
  private anchored = false
  private grounded = false
  private won = false
  private status!: Phaser.GameObjects.Text
  private projectileTimer?: Phaser.Time.TimerEvent

  constructor() {
    super('ExitCarrier')
  }

  create(): void {
    this.createTextures()
    this.createWorld()
    this.createActors()
    this.createInput()
    this.createHud()

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, 720)
    this.cameras.main.startFollow(this.player, true, 0.09, 0.09)
    this.cameras.main.setDeadzone(260, 160)

    this.projectileTimer = this.time.addEvent({
      delay: 1600,
      loop: true,
      callback: () => this.spawnProjectile(),
    })
  }

  update(): void {
    if (this.won) return

    this.grounded = this.player.body!.velocity.y > -0.2 && this.player.body!.velocity.y < 0.9
      && this.player.y > FLOOR_Y - 125

    const carryingPenalty = this.carrying ? 0.78 : 1
    const speed = 5.7 * carryingPenalty

    if (this.cursors.left.isDown) {
      this.player.setVelocityX(-speed)
      this.player.setFlipX(true)
    } else if (this.cursors.right.isDown) {
      this.player.setVelocityX(speed)
      this.player.setFlipX(false)
    } else {
      this.player.setVelocityX(this.player.body!.velocity.x * 0.82)
    }

    if (Phaser.Input.Keyboard.JustDown(this.jumpKey) && this.grounded) {
      this.player.setVelocityY(this.carrying ? -10.4 : -11.8)
    }

    if (Phaser.Input.Keyboard.JustDown(this.useKey)) {
      this.toggleCarry()
    }

    if (Phaser.Input.Keyboard.JustDown(this.anchorKey) && !this.carrying) {
      this.setDoorAnchored(!this.anchored)
    }

    if (Phaser.Input.Keyboard.JustDown(this.restartKey)) {
      this.scene.restart()
      return
    }

    if (this.carrying) this.updateDoorUse()
    this.checkFailState()
    this.checkGoal()
  }

  private createTextures(): void {
    const graphics = this.add.graphics()

    graphics.fillStyle(0x55d6ff)
    graphics.fillRoundedRect(0, 0, 44, 72, 10)
    graphics.generateTexture('player', 44, 72)
    graphics.clear()

    graphics.fillStyle(0xffc247)
    graphics.fillRoundedRect(0, 0, 42, 128, 7)
    graphics.lineStyle(5, 0x4b3114)
    graphics.strokeRoundedRect(2, 2, 38, 124, 6)
    graphics.fillStyle(0x4b3114)
    graphics.fillCircle(32, 65, 4)
    graphics.generateTexture('door', 42, 128)
    graphics.clear()

    graphics.fillStyle(0xff5f69)
    graphics.fillCircle(14, 14, 14)
    graphics.generateTexture('projectile', 28, 28)
    graphics.destroy()
  }

  private createWorld(): void {
    this.matter.world.setBounds(0, 0, WORLD_WIDTH, 720, 64, true, true, false, true)
    this.add.rectangle(WORLD_WIDTH / 2, FLOOR_Y + 35, WORLD_WIDTH, 70, 0x25304a)
    this.matter.add.rectangle(WORLD_WIDTH / 2, FLOOR_Y + 35, WORLD_WIDTH, 70, {
      isStatic: true,
      friction: 0.9,
      label: 'ground',
    })

    this.add.rectangle(1020, 560, 300, 28, 0x354565)
    this.matter.add.rectangle(1020, 560, 300, 28, { isStatic: true, label: 'platform' })
    this.add.rectangle(1750, 520, 250, 28, 0x354565)
    this.matter.add.rectangle(1750, 520, 250, 28, { isStatic: true, label: 'platform' })

    for (const [x, height] of [[1380, 120], [2300, 170], [2950, 110]] as Array<[number, number]>) {
      this.add.rectangle(x, FLOOR_Y - height / 2, 58, height, 0x495879)
      this.matter.add.rectangle(x, FLOOR_Y - height / 2, 58, height, {
        isStatic: true,
        label: 'obstacle',
      })
    }

    this.add.rectangle(3550, 610, 420, 18, 0x151b2b)
    this.add.text(3370, 620, '낙하산 구간', { color: '#7483a7', fontSize: '18px' })

    this.add.rectangle(4310, 545, 130, 210, 0x52d49a, 0.18)
      .setStrokeStyle(4, 0x52d49a)
    this.add.text(4235, 410, 'EXIT 설치 지점', {
      color: '#8fffc8',
      fontSize: '22px',
      fontStyle: 'bold',
    })
  }

  private createActors(): void {
    this.player = this.matter.add.sprite(180, 560, 'player')
      .setRectangle(40, 68)
      .setFixedRotation()
      .setFriction(0.05)
      .setFrictionAir(0.025)
      .setBounce(0)
      .setData('kind', 'player')

    this.door = this.matter.add.sprite(310, 550, 'door')
      .setRectangle(42, 128)
      .setMass(3.2)
      .setFriction(0.85)
      .setFrictionAir(0.025)
      .setBounce(0.08)
      .setData('kind', 'door')
  }

  private createInput(): void {
    const keyboard = this.input.keyboard
    if (!keyboard) throw new Error('Keyboard input is unavailable')

    this.cursors = keyboard.createCursorKeys()
    this.jumpKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)
    this.useKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F)
    this.anchorKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT)
    this.restartKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R)
  }

  private createHud(): void {
    this.add.text(26, 24, 'EXIT CARRIER', {
      color: '#ffffff',
      fontSize: '28px',
      fontStyle: 'bold',
    }).setScrollFactor(0)

    this.add.text(28, 62, '← → 이동   SPACE 점프   F 출구 사용   SHIFT 고정   R 재시작', {
      color: '#aebbd7',
      fontSize: '16px',
    }).setScrollFactor(0)

    this.status = this.add.text(28, 96, '출구에 가까이 가서 F로 들어 올리세요.', {
      color: '#ffd36a',
      fontSize: '18px',
    }).setScrollFactor(0)
  }

  private toggleCarry(): void {
    if (this.anchored) {
      this.setDoorAnchored(false)
      return
    }

    if (!this.carrying) {
      const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.door.x, this.door.y)
      if (distance > 155) {
        this.status.setText('출구에 더 가까이 가야 합니다.')
        return
      }

      this.carrying = true
      this.door.setIgnoreGravity(true)
      this.door.setVelocity(0, 0)
      this.status.setText('F를 누르고 있으면 방패, 공중에서는 낙하산으로 사용합니다.')
    } else {
      this.carrying = false
      this.door.setIgnoreGravity(false)
      this.door.setVelocity(this.player.body!.velocity.x, this.player.body!.velocity.y)
      this.status.setText('출구를 내려놓았습니다. SHIFT로 고정할 수 있습니다.')
    }
  }

  private updateDoorUse(): void {
    const facing = this.player.flipX ? -1 : 1
    const falling = this.player.body!.velocity.y > 2 && !this.grounded
    const using = this.useKey.isDown

    if (falling && using) {
      this.door.setPosition(this.player.x, this.player.y - 74)
      this.door.setRotation(Math.PI / 2)
      this.player.setVelocityY(Math.min(this.player.body!.velocity.y, 3.1))
      this.player.setVelocityX(this.player.body!.velocity.x * 0.992)
      this.status.setText('낙하산 사용 중')
    } else {
      const shieldOffset = using ? 50 : 36
      this.door.setPosition(this.player.x + facing * shieldOffset, this.player.y - 4)
      this.door.setRotation(using ? 0 : facing * 0.16)
      this.status.setText(using ? '방패 사용 중' : '출구 운반 중')
    }

    this.door.setVelocity(this.player.body!.velocity.x, this.player.body!.velocity.y)
    this.door.setAngularVelocity(0)
  }

  private setDoorAnchored(value: boolean): void {
    this.anchored = value
    this.door.setStatic(value)
    this.door.setTint(value ? 0xffe59a : 0xffffff)
    this.status.setText(value ? '출구가 고정되었습니다.' : '출구 고정이 해제되었습니다.')
  }

  private spawnProjectile(): void {
    if (this.won || this.player.x < 700 || this.player.x > 3300) return

    const projectile = this.matter.add.image(this.player.x + 720, this.player.y - 20, 'projectile')
      .setCircle(14)
      .setIgnoreGravity(true)
      .setVelocityX(-12)
      .setBounce(0.7)
      .setData('kind', 'projectile')

    projectile.setOnCollide((collision: Phaser.Types.Physics.Matter.MatterCollisionData) => {
      const other = collision.bodyA.gameObject === projectile
        ? collision.bodyB.gameObject
        : collision.bodyA.gameObject

      if (other === this.player) this.fail('투사체에 맞았습니다!')
      if (other === this.door) {
        projectile.setTint(0xffd36a)
        this.time.delayedCall(80, () => projectile.destroy())
      }
    })

    this.time.delayedCall(4500, () => projectile.destroy())
  }

  private checkGoal(): void {
    const inGoal = this.door.x > 4230 && this.door.x < 4390
      && this.door.y > 420 && this.door.y < 660
    const upright = Math.abs(Phaser.Math.Angle.Wrap(this.door.rotation)) < 0.3

    if (inGoal && upright && !this.carrying && this.anchored) {
      this.won = true
      this.projectileTimer?.remove()
      this.player.setVelocity(0, 0)
      this.status.setText('탈출 성공! R을 눌러 다시 시작')
      this.add.text(this.cameras.main.scrollX + 640, 260, 'ESCAPED!', {
        color: '#8fffc8',
        fontSize: '64px',
        fontStyle: 'bold',
        stroke: '#10251d',
        strokeThickness: 8,
      }).setOrigin(0.5)
    }
  }

  private checkFailState(): void {
    if (this.player.y > 760 || this.door.y > 800) this.fail('추락했습니다!')
  }

  private fail(message: string): void {
    if (this.won) return
    this.won = true
    this.projectileTimer?.remove()
    this.status.setText(`${message}  R로 재시작`)
    this.player.setTint(0xff5f69)
  }
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  width: 1280,
  height: 720,
  backgroundColor: '#0d1323',
  physics: {
    default: 'matter',
    matter: {
      gravity: { x: 0, y: 1.25 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [ExitCarrierScene],
}

new Phaser.Game(config)
