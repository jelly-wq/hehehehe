const SIZE = 20;
const DIRS = { 'ArrowUp': '上', 'ArrowDown': '下', 'ArrowLeft': '左', 'ArrowRight': '右' };
const DELTA = {
    '上': [0, 1],
    '下': [0, -1],
    '左': [-1, 0],
    '右': [1, 0],
};
const REV = { '上': '下', '下': '上', '左': '右', '右': '左' };

let state = {
    player: { x: 0, y: 0 },
    lastDir: '右',
    grid: {},
    monsters: [],
    turns: 1,
    score: 0,
    hasKey: false,
    keySpawned: false, // 紀錄密鑰是否已生成
    foundDoor: false,  // 紀錄是否已發現門
    exitPos: { x: 0, y: 0 },
    highScore: 0,
    inventory: {
        '🔨': 0, '⚔️': 0, '🔪': 0, '🪵': 0, '🎗️': 0, '🔱': 0,
        '🦴肢': 0, '🥩軀': 0
    },
    npcPos: { x: 0, y: 0 },
    npcActive: true,
    npcQuestStarted: false,
    meruruPos: { x: 0, y: 0 },
    meruruActive: true,
    meruruQuestStarted: false,
    meruruHunting: false,
    meruruWaitTurns: 0,
    meruruStunTimer: 0,
    rescueAvailable: false,
    waterCells: []
};

const ITEM_NAMES = {
    '🔨': '槌子', '⚔️': '長劍', '🔪': '刃',
    '🪵': '木棍', '🎗️': '沾有白色顏料的髮帶', '🔱': '簡易長矛',
    '🍎': '蘋果', '🫐': '藍莓', '🍈': '哈密瓜',
    '🦴肢': '奈葉香的四肢', '🥩軀': '奈葉香的軀幹'
};

function init() {
    const savedHighScore = localStorage.getItem('mazeHighScore');
    if (savedHighScore) state.highScore = parseInt(savedHighScore);

    for (let x = 0; x < SIZE; x++) {
        for (let y = 0; y < SIZE; y++) {
            state.grid[`${x},${y}`] = { doors: [], item: null, visited: false, isWater: false };
        }
    }

    const cx = Math.floor(Math.random() * (SIZE - 6)) + 3;
    const cy = Math.floor(Math.random() * (SIZE - 6)) + 3;
    for (let x = cx - 3; x <= cx + 3; x++) {
        for (let y = cy - 3; y <= cy + 3; y++) {
            if (state.grid[`${x},${y}`]) {
                if (Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1 || Math.random() < 0.4) {
                    state.grid[`${x},${y}`].isWater = true;
                    state.waterCells.push({ x, y });
                }
            }
        }
    }
    state.waterCells.forEach(cell => {
        Object.keys(DELTA).forEach(dir => {
            let [dx, dy] = DELTA[dir];
            let nx = cell.x + dx, ny = cell.y + dy;
            if (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE) {
                if (!state.grid[`${cell.x},${cell.y}`].doors.includes(dir)) state.grid[`${cell.x},${cell.y}`].doors.push(dir);
                if (state.grid[`${nx},${ny}`] && !state.grid[`${nx},${ny}`].doors.includes(REV[dir])) state.grid[`${nx},${ny}`].doors.push(REV[dir]);
            }
        });
    });

    generateMaze(0, 0);

    do { state.npcPos = { x: Math.floor(Math.random() * SIZE), y: Math.floor(Math.random() * SIZE) }; }
    while (state.grid[`${state.npcPos.x},${state.npcPos.y}`].isWater || (state.npcPos.x < 3 && state.npcPos.y < 3));

    do { state.meruruPos = { x: Math.floor(Math.random() * SIZE), y: Math.floor(Math.random() * SIZE) }; }
    while (state.grid[`${state.meruruPos.x},${state.meruruPos.y}`].isWater || (Math.abs(state.meruruPos.x - state.npcPos.x) < 5));

    do { state.exitPos = { x: Math.floor(Math.random() * SIZE), y: Math.floor(Math.random() * SIZE) }; }
    while (Math.abs(state.exitPos.x - state.player.x) + Math.abs(state.exitPos.y - state.player.y) < 12 || state.grid[`${state.exitPos.x},${state.exitPos.y}`].isWater);

    spawnItems('🍎', 20); spawnItems('🫐', 10); spawnItems('🍈', 2);
    spawnItems('🔨', 4); spawnItems('⚔️', 4); spawnItems('🪵', 12);

    for (let i = 0; i < 4; i++) spawnMonster();

    updateCraftingUI();
    addLog(`你是魔丸，被抓到了這裡，逃離這裡!!!否則就會......`);
    render();
}

function generateMaze(x, y) {
    state.grid[`${x},${y}`].visited = true;
    let dirs = ['上', '下', '左', '右'].sort(() => Math.random() - 0.5);
    for (let dir of dirs) {
        let [dx, dy] = DELTA[dir];
        let nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE && !state.grid[`${nx},${ny}`].visited && !state.grid[`${nx},${ny}`].isWater) {
            state.grid[`${x},${y}`].doors.push(dir);
            state.grid[`${nx},${ny}`].doors.push(REV[dir]);
            generateMaze(nx, ny);
        }
    }
}

function spawnItems(icon, count) {
    let c = 0;
    while (c < count) {
        let rx = Math.floor(Math.random() * SIZE), ry = Math.floor(Math.random() * SIZE);
        if (!state.grid[`${rx},${ry}`].item && !state.grid[`${rx},${ry}`].isWater && (rx !== state.player.x || ry !== state.player.y)) {
            state.grid[`${rx},${ry}`].item = icon;
            c++;
        }
    }
}

function spawnMonster() {
    let rx, ry;
    do { rx = Math.floor(Math.random() * SIZE); ry = Math.floor(Math.random() * SIZE); }
    while (Math.abs(rx - state.player.x) + Math.abs(ry - state.player.y) <= 4 || (state.grid[`${rx},${ry}`] && state.grid[`${rx},${ry}`].isWater));
    state.monsters.push({ x: rx, y: ry });
}

window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (DIRS[e.code]) { e.preventDefault(); handleMove(DIRS[e.code]); }
    else if (e.code === 'Space') { e.preventDefault(); handleSpaceAction(); }
    else if (e.code === 'Escape') { e.preventDefault(); handleWait(); }
});

function handleWait() {
    state.turns++;
    addLog(`⏳ 你在原地待命了一回合。`);
    postMoveUpdate();
}

function handleSpaceAction() {
    if (state.npcActive && state.player.x === state.npcPos.x && state.player.y === state.npcPos.y) {
        if (state.inventory['⚔️'] > 0) {
            state.inventory['⚔️']--;
            state.npcActive = false;
            state.inventory['🦴肢']++;
            state.inventory['🥩軀']++;
            state.rescueAvailable = false;
            addLog(`🩸 <span style="color:#ff4757;">你揮動長劍對奈葉香進行了超級拆解...</span>`);
            render();
            return;
        } else {
            addLog(`⚔️ 你需要長劍才能進行拆解！`);
        }
    }
    handleBreakWall();
}

function handleMove(dir) {
    state.lastDir = dir;
    const currentTile = state.grid[`${state.player.x},${state.player.y}`];
    if (!currentTile.doors.includes(dir)) {
        addLog(`🧱 這裡有牆壁。`);
        render();
        return;
    }
    let [dx, dy] = DELTA[dir];
    let nx = state.player.x + dx;
    let ny = state.player.y + dy;

    if (nx === state.exitPos.x && ny === state.exitPos.y) {
        if (!state.hasKey) {
            if (!state.foundDoor) {
                state.foundDoor = true;
                spawnKeyNearDoor();
            }
            addLog(`🚪 門已上鎖，需要密鑰🔑！`);
        }
    }

    state.player.x = nx;
    state.player.y = ny;
    state.turns++;

    let target = state.grid[`${state.player.x},${state.player.y}`];
    if (target && target.item) {
        const item = target.item;
        if (item === '🔑') {
            state.hasKey = true;
            state.score += 5;
            addLog("🔑 取得密鑰！獲得 5 分！");
        }
        else if (item === '🔨') { state.inventory['🔨'] += 3; addLog(`🔨 槌子耐久 +3`); }
        else if (item === '⚔️') { state.inventory['⚔️'] += 2; addLog(`⚔️ 長劍耐久 +2`); }
        else if (['🍎', '🫐', '🍈'].includes(item)) {
            let pts = { '🍎': 1, '🫐': 3, '🍈': 10 }[item];
            state.score += pts;
            addLog(`🎁 獲得 ${ITEM_NAMES[item]}：獲得 ${pts} 分！`);
            flashScore(pts);
        } else if (state.inventory.hasOwnProperty(item)) {
            state.inventory[item]++; addLog(`🎒 撿到 ${ITEM_NAMES[item]}`); checkCrafting();
        }
        target.item = null;
    }
    postMoveUpdate();
}

function spawnKeyNearDoor() {
    if (state.keySpawned) return;
    let attempts = 0;
    while (attempts < 100) {
        let rx = state.exitPos.x + Math.floor(Math.random() * 9) - 4;
        let ry = state.exitPos.y + Math.floor(Math.random() * 9) - 4;

        if (rx >= 0 && rx < SIZE && ry >= 0 && ry < SIZE) {
            let cell = state.grid[`${rx},${ry}`];
            if (!cell.item && !cell.isWater && (rx !== state.exitPos.x || ry !== state.exitPos.y)) {
                cell.item = '🔑';
                state.keySpawned = true;
                addLog(`✨ 門鎖感應到了... 密鑰 🔑！`);
                break;
            }
        }
        attempts++;
    }
}

function flashScore(points) {
    const scoreEl = document.getElementById('score');
    scoreEl.innerText = state.score + ` (+${points})`;
    scoreEl.style.color = '#ffeb3b';
    scoreEl.style.transform = 'scale(1.2)';
    setTimeout(() => {
        scoreEl.style.color = '';
        scoreEl.style.transform = '';
        scoreEl.innerText = state.score;
    }, 500);
}

function postMoveUpdate() {
    if (state.npcActive && state.turns > 250) {
        state.npcActive = false;
        startMeruruHunt("回合過久... 奈葉香離開了。");
    }
    if (!state.meruruHunting && state.turns > 500) {
        startMeruruHunt("在迷宮待太久了... 梅露露開始清理。");
    }

    if (state.npcActive && state.player.x === state.npcPos.x && state.player.y === state.npcPos.y) {
        if (!state.npcQuestStarted) {
            state.npcQuestStarted = true;
            addLog(`👩 奈葉香：「有看到我的髮帶嗎？」`);
            if (state.waterCells.length > 0) {
                const rw = state.waterCells[Math.floor(Math.random() * state.waterCells.length)];
                state.grid[`${rw.x},${rw.y}`].item = '🎗️';
            }
        } else if (state.inventory['🎗️'] > 0) {
            state.score += 20;
            state.inventory['🎗️'] = 0;
            state.npcActive = false;
            state.rescueAvailable = true;
            addLog(`✨ 歸還髮帶！`);
            startMeruruHunt("奈葉香已離開，梅露露開始執行魔丸清理。");
        }
    }

    if (state.meruruActive && state.player.x === state.meruruPos.x && state.player.y === state.meruruPos.y) {
        if (!state.meruruQuestStarted) {
            state.meruruQuestStarted = true;
            addLog(`⚪ 梅露露：「正しくないです！你可以幫我找到大魔丸嗎 ? 如果你把他$#&$^的話，把^&&^$*%給我」`);
        } else if (state.inventory['🦴肢'] > 0 && state.inventory['🥩軀'] > 0 && !state.meruruHunting) {
            state.score += 30;
            state.inventory['🦴肢'] = 0; state.inventory['🥩軀'] = 0;
            state.rescueAvailable = false;
            startMeruruHunt("你也是魔丸，必須清理。");
        }
    }

    if (state.meruruHunting) {
        if (state.meruruWaitTurns > 0) {
            state.meruruWaitTurns--;
            if (state.meruruWaitTurns === 0) addLog(`⚪ 梅露露：「目標鎖定，開始清理。」`);
        } else if (state.meruruStunTimer > 0) {
            state.meruruStunTimer--;
            if (state.meruruStunTimer === 0) addLog(`⚪ 梅露露恢復了行動！`);
        } else if (state.turns % 2 === 0) {
            moveMeruruTowardsPlayer();
        }

        if (state.meruruPos.x === state.player.x && state.meruruPos.y === state.player.y) {
            if (state.meruruWaitTurns <= 0 && state.meruruStunTimer <= 0) {
                handleMeruruCollision();
                return;
            }
        }
    }

    if (state.turns % 3 === 0) moveMonsters();
    processCombat();

    if (state.player.x === state.exitPos.x && state.player.y === state.exitPos.y && state.hasKey) {
        if (state.score > state.highScore) localStorage.setItem('mazeHighScore', state.score);
        // 加入回合數顯示
        alert(`🎉 成功逃脫！\n⭐ 最終得分：${state.score}\n🕒 總耗費回合：${state.turns}`);
        location.reload();
    }
    if (state.turns % 30 === 0) spawnMonster();
    render();
}

function handleMeruruCollision() {
    if (state.rescueAvailable) {
        addLog(`👩 奈葉香：「我只能幫你到這裡！」`);
        addLog(`💥 梅露露暈眩了 5 回合！`);
        state.meruruStunTimer = 5;
        state.rescueAvailable = false;
        render();
    } else {
        gameOver("⚪ 梅露露：「清理完成。」");
    }
}

function startMeruruHunt(reason) {
    if (state.meruruHunting) return;
    state.meruruHunting = true;
    state.meruruWaitTurns = 3;
    addLog(`<span style="color:red; font-weight:bold;">⚪ 梅露露：「${reason}」</span>`);
}

function moveMeruruTowardsPlayer() {
    const startX = state.meruruPos.x, startY = state.meruruPos.y;
    const endX = state.player.x, endY = state.player.y;
    let queue = [{ x: startX, y: startY, path: [] }];
    let visited = new Set([`${startX},${startY}`]);
    let nextStepCoords = null;
    let foundPath = false;

    // 執行 BFS 尋路
    while (queue.length > 0) {
        let current = queue.shift();
        let { x, y, path } = current;

        if (x === endX && y === endY) {
            if (path.length > 0) {
                nextStepCoords = path;
                foundPath = true;
            }
            break;
        }

        const currentTile = state.grid[`${x},${y}`];
        if (!currentTile) continue;

        for (const dir of currentTile.doors) {
            const [dx, dy] = DELTA[dir];
            const nx = x + dx, ny = y + dy;
            const nextPos = `${nx},${ny}`;
            if (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE && !visited.has(nextPos) && !state.grid[nextPos].isWater) {
                visited.add(nextPos);
                queue.push({ x: nx, y: ny, path: [...path, { x: nx, y: ny }] });
            }
        }
    }

    // --- 修正邏輯：如果找不到路徑，則隨機移動 ---
    if (foundPath && nextStepCoords) {
        // 找到路徑，向第一步移動
        state.meruruPos.x = nextStepCoords[0].x;
        state.meruruPos.y = nextStepCoords[0].y;
    } else {
        // 找不到路徑 (玩家在隔離區域)，進行隨機移動
        const currentTile = state.grid[`${state.meruruPos.x},${state.meruruPos.y}`];
        if (currentTile && currentTile.doors.length > 0) {
            const randomDir = currentTile.doors[Math.floor(Math.random() * currentTile.doors.length)];
            const [dx, dy] = DELTA[randomDir];
            const nx = state.meruruPos.x + dx;
            const ny = state.meruruPos.y + dy;

            // 確保隨機移動不會進入水域（雖然按理說應該也不會）
            if (state.grid[`${nx},${ny}`] && !state.grid[`${nx},${ny}`].isWater) {
                state.meruruPos.x = nx;
                state.meruruPos.y = ny;
            }
        }
    }
}


function processCombat() {
    if (state.inventory['🔱'] > 0) {
        let mIdx = state.monsters.findIndex(m => Math.abs(m.x - state.player.x) <= 1 && Math.abs(m.y - state.player.y) <= 1);
        if (mIdx !== -1) {
            state.monsters.splice(mIdx, 1);
            state.inventory['🔱']--; state.inventory['🎗️']++; state.score += 1;
            addLog("🔱 簡易長矛擊殺怪物！");
            addLog("🔱 簡易長矛已解體！");
            checkCrafting();
        }
    }
    let mIdx = state.monsters.findIndex(m => m.x === state.player.x && m.y === state.player.y);
    if (mIdx !== -1) {
        if (state.inventory['⚔️'] > 0) {
            state.monsters.splice(mIdx, 1);
            state.inventory['⚔️']--; state.inventory['🔪']++; state.score += 3;
            addLog(`⚔️ 斬殺怪物！`);
            addLog(`⚔️ 碎裂`);
            checkCrafting();
        } else {
            gameOver("👹 被怪物抓住了！");
        }
    }
}

function moveMonsters() {
    state.monsters.forEach(m => {
        let p = state.grid[`${m.x},${m.y}`].doors;
        if (p.length > 0) {
            let d = p[Math.floor(Math.random() * p.length)];
            let [dx, dy] = DELTA[d];
            if (state.grid[`${m.x + dx},${m.y + dy}`] && !state.grid[`${m.x + dx},${m.y + dy}`].isWater) {
                m.x += dx; m.y += dy;
            }
        }
    });
}

function handleBreakWall() {
    if (state.inventory['🔨'] <= 0) return;
    const [dx, dy] = DELTA[state.lastDir];
    const nx = state.player.x + dx, ny = state.player.y + dy;
    if (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE) {
        if (!state.grid[`${state.player.x},${state.player.y}`].doors.includes(state.lastDir)) {
            state.grid[`${state.player.x},${state.player.y}`].doors.push(state.lastDir);
            state.grid[`${nx},${ny}`].doors.push(REV[state.lastDir]);
            state.inventory['🔨']--;
            addLog(`🔨 破牆 (剩餘: ${state.inventory['🔨']})`);
            postMoveUpdate();
        }
    }
}

function updateQuests() {
    const qList = document.getElementById('quest-list');
    const dHint = document.getElementById('dynamic-hint');
    if (!qList || !dHint) return;

    let quests = [];

    if (!state.foundDoor) {
        quests.push("尋找迷宮出口 🚩");
    } else if (!state.hasKey) {
        quests.push("尋找密鑰 🔑 (在門附近)");
    } else {
        quests.push("<span style='color:#2ecc71'>✔ 前往出口 🚪</span>");
    }

    if (state.npcActive && state.npcQuestStarted) {
        quests.push(state.inventory['🎗️'] > 0 ? "歸還髮帶給少女 ⚫" : "在水域尋找髮帶 🎗️");
    }

    if (state.meruruActive && state.meruruQuestStarted && !state.meruruHunting) {
        quests.push("幫梅露露尋找大魔丸 並把^&&^$*%交給他 ⚪");
    }

    if (state.meruruHunting) {
        quests.push("<span style='color:#ff4757'>💀 避開梅露露！</span>");
        dHint.innerText = "她追過來了！快利用牆壁甩開她！";
    } else {
        dHint.innerText = state.foundDoor && !state.hasKey ? "門就在那裡，但鑰匙似乎掉在不遠處。" : "這迷宮似乎隱藏著某些「非人」的秘密，先探索四周吧。";
    }
    qList.innerHTML = quests.map(q => `<li>${q}</li>`).join('');
}

function checkCrafting() {
    if (state.inventory['🔪'] > 0 && state.inventory['🪵'] > 0 && state.inventory['🎗️'] > 0) {
        state.inventory['🔪']--; state.inventory['🪵']--; state.inventory['🎗️']--;
        state.inventory['🔱']++;
        addLog("🛠️ 自動合成：簡易長矛 🔱。");
    }
}

function updateCraftingUI() {
    const box = document.getElementById('inventory-box');
    if (!document.getElementById('formula')) {
        const f = document.createElement('div');
        f.id = 'formula';
        f.style = "font-size:11px; color:#888; margin-top:10px; border-top:1px solid #333; padding-top:5px;";
        f.innerHTML = "📜 刃🔪+木🪵+髮帶🎗️=🔱<br>⌨️ 空白:破牆 / 重疊少女+⚔️:拆解";
        box.appendChild(f);
    }
}

function render() {
    const maze = document.getElementById('maze-grid');
    maze.innerHTML = '';
    document.getElementById('turns').innerText = state.turns;
    document.getElementById('score').innerText = state.score;
    document.getElementById('key-status').innerText = state.hasKey ? "✅" : (state.keySpawned ? "🗝️" : "❌");
    document.getElementById('high-score').innerText = state.highScore;

    let invStr = "";
    for (let k in state.inventory) { if (state.inventory[k] > 0) invStr += `${k}x${state.inventory[k]} `; }
    document.getElementById('inventory-list').innerText = invStr || "空無一物";

    updateQuests();

    const arrowIcons = { '上': '▲', '下': '▼', '左': '◀', '右': '▶' };
    for (let y = SIZE - 1; y >= 0; y--) {
        for (let x = 0; x < SIZE; x++) {
            const cell = document.createElement('div');
            const data = state.grid[`${x},${y}`];
            cell.className = 'cell';
            if (data.isWater) cell.style.backgroundColor = '#1a3a5a';
            if (data.doors.includes('上')) cell.classList.add('d-up');
            if (data.doors.includes('下')) cell.classList.add('d-down');
            if (data.doors.includes('左')) cell.classList.add('d-left');
            if (data.doors.includes('右')) cell.classList.add('d-right');

            if (x === state.player.x && y === state.player.y) {
                cell.innerText = arrowIcons[state.lastDir];
                cell.classList.add('player');
            } else if (state.meruruActive && x === state.meruruPos.x && y === state.meruruPos.y) {
                cell.innerText = state.meruruStunTimer > 0 ? '😵' : '⚪';
                if (state.meruruHunting) {
                    if (state.meruruWaitTurns > 0) cell.style.filter = "grayscale(100%) opacity(0.8)";
                    else if (state.meruruStunTimer <= 0) cell.style.boxShadow = "inset 0 0 8px red, 0 0 10px red";
                }
            } else if (state.npcActive && x === state.npcPos.x && y === state.npcPos.y) {
                cell.innerText = '⚫';
            } else if (state.monsters.some(m => m.x === x && m.y === y)) {
                cell.innerText = '👹';
            } else if (data.item) {
                cell.innerText = data.item;
            } else if (x === state.exitPos.x && y === state.exitPos.y) {
                cell.innerText = '🚪';
            }
            maze.appendChild(cell);
        }
    }
}

function gameOver(msg) {
    // 加入回合數顯示
    alert(`${msg}\n❌ 遊戲結束。\n🕒 總耗費回合：${state.turns}\n⭐ 最終得分：${state.score}`);
    location.reload();
}

function addLog(msg) {
    const l = document.getElementById('logs');
    const d = document.createElement('div');
    d.innerHTML = `> ${msg}`;
    l.prepend(d);
}

init();