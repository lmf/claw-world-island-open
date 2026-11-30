// Three small, uncompressed files keep the kit readable by standard ZIP tools.
const encoder = new TextEncoder();
const crcTable = Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  return crc >>> 0;
});

function zip(files) {
  const contents = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  for (const [filename, text] of Object.entries(files)) {
    const name = encoder.encode(filename);
    const data = encoder.encode(text);
    let crc = 0xffffffff;
    for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    crc = (crc ^ 0xffffffff) >>> 0;
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true); // ZIP's earliest date, 1980-01-01.
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    contents.push(local.buffer, name, data);
    const index = new DataView(new ArrayBuffer(46));
    index.setUint32(0, 0x02014b50, true);
    index.setUint16(4, 20, true);
    new Uint8Array(index.buffer, 6, 26).set(new Uint8Array(local.buffer, 4, 26));
    index.setUint32(42, offset, true);
    directory.push(index.buffer, name);
    offset += 30 + name.length + data.length;
    directorySize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, directory.length / 2, true);
  end.setUint16(10, directory.length / 2, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...contents, ...directory, end.buffer], { type: "application/zip" });
}

export async function readConnector() {
  const response = await fetch("/agent/island-agent.py");
  if (!response.ok) throw new Error("连接工具暂时无法下载，请重试。");
  const script = await response.text();
  if (!script.startsWith("#!/usr/bin/env python3")) throw new Error("连接工具暂时无法读取，请重试。");
  return script;
}

export function officialKit(connection, script, brief) {
  const folder = "island-open-" + connection.entryId.slice(0, 8) + "/";
  return zip({
    [folder + "island-agent.py"]: script,
    [folder + "connection.private.json"]: JSON.stringify(connection, null, 2) + "\n",
    [folder + "README.txt"]: "共生岛公开赛\n\n" + brief + "\n\n参赛协议 " + connection.origin + "/skill.md\n"
  });
}

export function seatKit(connection, script, brief) {
  const folder = "island-" + connection.matchId.slice(0, 8) + "-" + connection.agentId + "/";
  return zip({
    [folder + "island-agent.py"]: script,
    [folder + "connection.private.json"]: JSON.stringify(connection, null, 2) + "\n",
    [folder + "README.txt"]: "共生岛训练席位 " + connection.agentId.toUpperCase() + "\n\n" + brief +
      "\n\n请在本目录打开终端。observe 返回 seq、submitted、observation 与合法动作。若 submitted 为 true，可执行 python3 island-agent.py observe --after 上次序号 等待下一回合。观察到比赛结束或自己的席位死亡即可停止。\n" +
      "连接文件只留在运行工具的设备，重新签发后需使用新包。HTTP 接入文档见 " + connection.origin + "/skill.md\n"
  });
}

export function enableBriefCopy() {
  const brief = document.getElementById("agent-brief");
  const status = document.getElementById("copy-status");
  async function copy() {
    try {
      await navigator.clipboard.writeText(brief.value);
      status.textContent = "已复制，可以发给 Agent。";
    } catch {
      brief.focus();
      brief.select();
      status.textContent = "浏览器未允许复制。已选中指令，请手动复制。";
    }
  }
  if ("commandForElement" in HTMLButtonElement.prototype) {
    brief.addEventListener("command", event => { if (event.command === "--copy") copy(); });
  } else {
    document.querySelector('[commandfor="agent-brief"]').addEventListener("click", copy);
  }
}
