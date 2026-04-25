import { parseArgs } from "util";

type AbilityName = "Damage Reduction" | "Power Strike" | "Second Wind";

interface Ability {
    name: AbilityName;
    onDefend?: (incomingDamage: number) => {damage: number; activated: boolean};
    onAttack?: (baseDamage: number) => {damage: number; activated: boolean};
    onAfterTakeDamage?: (newHealth: number) => {heal: number; activated: boolean};
}

interface Character {
    name: string;
    health: number;
    attack: number;
    defense: number;
    ability: Ability | null;
}

// DEFINIREA CONSTANTELOR 

// SPECIFICE CARACTERULUI
const ACTIVATION_CHANCE = 0.25; 
const STARTING_HEALTH = 100;
const ATTACK_MIN = 15;
const ATTACK_MAX = 20;
const DEFENSE_MIN = 10;
const DEFENSE_MAX = 15;

// SPECIFICE ABILITATILOR SPECIALE

const DAMAGE_REDUCTION_MULTIPLIER = 0.5;
const POWER_STRIKE_MULTIPLIER = 1.5;
const SECOND_WIND_HEAL = 5;
const SECOND_WIND_THRESHOLD = 30; 

//FUNCTII AJUTATOARE

function randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function activates(): boolean {
    return Math.random() < ACTIVATION_CHANCE;
}

//DEFINIREA ABILITATILOR

const ABILITY_DEFINITIONS: readonly Ability[] = [
    {
        name: "Damage Reduction",
        onDefend: (incomingDamage)=>{
            const activated = activates();
            return {
                damage: activated ? Math.floor(incomingDamage * DAMAGE_REDUCTION_MULTIPLIER) : incomingDamage,
                activated,
            };
        },
    },
    {
        name: "Power Strike",
        onAttack: (baseDamage)=>{
            const activated = activates();
            return {
                damage: activated ? Math.floor(baseDamage * POWER_STRIKE_MULTIPLIER) : baseDamage,
                activated,
            }
        },
    },
    {
        name: "Second Wind",
        onAfterTakeDamage: (newHealth)=>{
            const activated = newHealth <= SECOND_WIND_THRESHOLD && activates() ;
            return {
                heal: activated ? SECOND_WIND_HEAL : 0,
                activated,
            };
        },
    }

] as const;

function randomAbility(): Ability{
    return ABILITY_DEFINITIONS[randomInt(0, ABILITY_DEFINITIONS.length - 1)];
}

function createCharacter(name: string, fixedAbility: boolean): Character {
    return {
        name,
        health: STARTING_HEALTH,
        attack: randomInt(ATTACK_MIN, ATTACK_MAX),
        defense: randomInt(DEFENSE_MIN, DEFENSE_MAX),
        ability: fixedAbility ? randomAbility() : null,
    };
}

// PARTEA DE COMBAT

interface RoundResult {
    attackerName: string;
    defenderName: string;
    abilityActivatedMessage: string;
    defenderHealthAfter: number;
}

function processAttack(
    attacker: Character,
    defender: Character,
    perRound: boolean
): RoundResult {
    // rezolva abilitatea de atac a atacatorului
    const attackAbility = perRound ? randomAbility() : attacker.ability;
    let normalDamage = attacker.attack;
    let attackActivatedMessage = "";
    if (attackAbility?.onAttack) {
        const result = attackAbility.onAttack(normalDamage);
        if(result.activated){
            normalDamage = result.damage;
            attackActivatedMessage += `${attacker.name} activates ${attackAbility.name}`;
        }
        }
    // damage net dupa aparare
    const netDamage = Math.max(0, normalDamage - defender.defense);

    // rezolva abilitatea de aparare a defenderului
    const defendAbility = perRound ? randomAbility() : defender.ability;
    let finalDamage = netDamage;
    let defendActivatedMessage = "";

    if(defendAbility?.onDefend){
        const result = defendAbility.onDefend(netDamage);
        if(result.activated){
            finalDamage = result.damage;
            defendActivatedMessage += `${defender.name} activates ${defendAbility.name}`;
        }
    }
    
    defender.health = Math.max(0, defender.health - finalDamage);

    // rezolva abilitatea de dupa damage a defenderului
    if(defendAbility?.onAfterTakeDamage){
        const result = defendAbility.onAfterTakeDamage(defender.health);
        if(result.activated){
            defender.health += result.heal;
            defendActivatedMessage += `${defender.name} activates ${defendAbility.name}`;
        }
    }

    const abilityActivatedMsg = attackActivatedMessage && defendActivatedMessage?  
    `${attackActivatedMessage} \n ${defendActivatedMessage}`: attackActivatedMessage || 
    defendActivatedMessage || "No abilities activated";

        return {
            attackerName: attacker.name,
            defenderName: defender.name,
            abilityActivatedMessage: abilityActivatedMsg,
            defenderHealthAfter: defender.health
        };
    }
    


// RULARE JOC O SINGURA DATA

function runGame(silent = false, perRound = false): string {
    const c1 = createCharacter("Character 1", !perRound);
    const c2 = createCharacter("Character 2", !perRound);

    const lines: string[] = [];
    const log = (msg : string)=> lines.push(msg);

    log(`Character 1: attack = ${c1.attack}, defense = ${c1.defense}${c1.ability ? `, ability = ${c1.ability.name}` : ""}`);
    log(`Character 2: attack = ${c2.attack}, defense = ${c2.defense}${c2.ability ? `, ability = ${c2.ability.name}` : ""}`);
    log("");

    // alegem random cine ataca primul

    let [first, second] = Math.random() < 0.5 ? [c1, c2] : [c2, c1];

    let round = 1;

    while(c1.health > 0 && c2.health > 0){
        log(`Round ${round}: `);

        // First attacker
        const r1 = processAttack(first, second, perRound);
        log(`${r1.attackerName} attacks`);
        log(r1.abilityActivatedMessage);
        log(`${r1.defenderName} has ${r1.defenderHealthAfter} health`);
 
        if (second.health <= 0) break;
 
        // Second attacker
        const r2 = processAttack(second, first, perRound);
        log(`${r2.attackerName} attacks`);
        log(r2.abilityActivatedMessage);
        log(`${r2.defenderName} has ${r2.defenderHealthAfter} health`);
        log("");

        round++;
    }

    const winner = c1.health > 0 ? c1.name : c2.name;
    log(`${winner} won!`);
    if(!silent){
        console.log(lines.join("\n"));
    }
    return winner;
}
        
    // RULARE MULTIPLE PENTRU A VEDEA DISTRIBUTIA VICTORIILOR

function runMultipleGames(iter: number, perRound: boolean): void {
    const wins: Record<string, number> = {"Character 1" :0, "Character 2": 0};

    for(let i = 0; i < iter; i++){
        const winner = runGame(true, perRound);
        wins[winner]++;
    }
    console.log(`Rezultate dupa ${iter} iteratii de joc: `);
    for(const [name,count] of Object.entries(wins)){
        const rate = ((count / iter) * 100).toFixed(1);
        console.log(`${name} ${count} wins: (${rate}%)`);
    }
}

// RULARE JOC

 const {values : flags} = parseArgs({
    args: process.argv.slice(2),
    options: {
        "simulate": { type: "boolean", default: false },
        "per-round": { type: "boolean", default: false },
    },
    strict: false,
});
const perRound = flags["per-round"] as boolean;

if (flags["simulate"]) {
  runMultipleGames(1000, perRound);
} else {
  runGame(false, perRound);
}





// npm start                           # un singur duel, abilitate fixa
// npm start -- --simulate             # 1000 de jocuri + statistici
// npm start -- --per-round            # un singur duel, abilitate per-runda
// npm start -- --simulate --per-round # 1000 de jocuri + per-runda