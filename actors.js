class Actor {
    constructor(name, isPlayer) {
        this.name = name;
        this.isPlayer = isPlayer;
        this.hp = 30;
        this.maxHp = 30;
        this.mana = 1;
        this.maxMana = 1;
        this.armor = { val: 0, level: 0, card: null };
        this.hand = [];
        this.hero = null;
        this.breakBonus = 0;
        this.skillUsedThisTurn = 0;
    }

    takeDamage(amount, sourceDetails) {
        let actualHpDmg = 0;
        let broken = false;
        let text = "";

        if (this.armor.val > 0) {
            const attackLvl = sourceDetails.attackLevel || 0;
            const bonus = sourceDetails.breakBonus || 0; 
            
            if ((attackLvl + bonus) > this.armor.level) {
                text = `[击穿!] 护盾失效! `;
                this.breakArmor();
                actualHpDmg = amount;
                broken = true;
            } else {
                if (this.armor.val >= amount) {
                    this.armor.val -= amount;
                    this.checkArmorDepletion();
                    text = `护盾吸收 ${amount} 伤害`;
                    actualHpDmg = 0;
                } else {
                    actualHpDmg = amount - this.armor.val;
                    text = `护盾吸收 ${this.armor.val} 伤害, 溢出 ${actualHpDmg}`;
                    this.breakArmor();
                }
            }
        } else {
            actualHpDmg = amount;
        }

        this.hp -= actualHpDmg;
        if (this.hp < 0) this.hp = 0;
        return { hpDmg: actualHpDmg, broken, text };
    }

    heal(amount) {
        this.hp += amount;
        if(this.hp > this.maxHp) this.hp = this.maxHp;
    }

    gainArmor(amount, level, card) {
        this.armor.val += amount;
        if (level >= this.armor.level || this.armor.card === null) {
            if (card) this.armor.card = card;
        }
        this.armor.level = Math.max(this.armor.level, level);
    }

    breakArmor() {
        this.armor.val = 0;
        this.armor.level = 0;
        this.armor.card = null;
    }

    checkArmorDepletion() {
        if (this.armor.val <= 0) {
            this.breakArmor();
        }
    }

    resetTurnFlags() {
        this.breakBonus = 0;
        this.skillUsedThisTurn = 0;
    }
}
