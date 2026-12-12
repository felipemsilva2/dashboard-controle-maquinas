const fs = require("fs");
const path = require("path");

const REDIS_KEY = "tredf_maquinas_dashboard_v1";

function getRedisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

async function redisCommand(cfg, commandParts) {
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(commandParts)
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Redis HTTP ${res.status}: ${text}`);
  }
  const json = await res.json();
  return json.result;
}

function loadSeedData() {
  const seedPath = path.join(process.cwd(), "dados.json");
  const raw = fs.readFileSync(seedPath, "utf8");
  return JSON.parse(raw);
}

async function getOrInitData(cfg) {
  const raw = await redisCommand(cfg, ["GET", REDIS_KEY]);
  if (raw) {
    return JSON.parse(raw);
  }
  const seed = loadSeedData();
  await redisCommand(cfg, ["SET", REDIS_KEY, JSON.stringify(seed)]);
  return seed;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const cfg = getRedisConfig();
  if (!cfg) {
    return res.status(503).json({
      error: "Banco não configurado na Vercel. Conecte o Upstash Redis (Storage) ao projeto."
    });
  }

  try {
    if (req.method === "GET") {
      const data = await getOrInitData(cfg);
      return res.status(200).json(data);
    }

    if (req.method === "PATCH") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      const { action, type, id, patch, item } = body || {};

      if (action === "add" && type === "inventario" && item && item.computador) {
        const data = await getOrInitData(cfg);
        const status = ["pending", "in_progress", "done"].includes(item.status)
          ? item.status
          : item.atualizacaoFeita
          ? "done"
          : "pending";
        const newItem = {
          id: String(item.id || `inv-${Date.now()}`),
          andar: String(item.andar || "Sem andar definido").trim(),
          computador: String(item.computador).trim(),
          setorInferido: String(item.setorInferido || String(item.computador).trim().split(/[-_]/)[0]).trim().toUpperCase(),
          tipo: String(item.tipo || "Desktop").trim(),
          so: "Microsoft Windows 10 Professional Edition, 64-bit",
          ultimoInventario: String(item.ultimoInventario || item.atualizadoEm || ""),
          diasSemAtualizar: 0,
          trocaFeita: false,
          status,
          atualizacaoFeita: status === "done",
          observacao: String(item.observacao || ""),
          agendadoPara: String(item.agendadoPara || ""),
          atualizadoEm: String(item.atualizadoEm || ""),
          responsavel: String(item.responsavel || "")
        };
        data.inventario.unshift(newItem);
        await redisCommand(cfg, ["SET", REDIS_KEY, JSON.stringify(data)]);
        return res.status(200).json({ ok: true, item: newItem });
      }

      if (action === "add" && type === "sessoes" && item && item.setor) {
        const data = await getOrInitData(cfg);
        const dell7010 = Math.max(0, Number(item.dell7010) || 0);
        const dell7040 = Math.max(0, Number(item.dell7040) || 0);
        const dell7050 = Math.max(0, Number(item.dell7050) || 0);
        const hp = Math.max(0, Number(item.hp) || 0);
        const total = Math.max(1, dell7010 + dell7040 + dell7050 + hp);
        const status = ["pending", "in_progress", "done"].includes(item.status)
          ? item.status
          : item.sessaoConcluida
          ? "done"
          : "pending";
        const newItem = {
          id: String(item.id || `sess-${Date.now()}`),
          andar: String(item.andar || "Sem andar definido").trim(),
          setor: String(item.setor).trim(),
          dell7010,
          dell7040,
          dell7050,
          hp,
          total,
          status,
          sessaoConcluida: status === "done",
          trocasConcluidas: status === "done" ? total : 0,
          observacao: String(item.observacao || ""),
          agendadoPara: String(item.agendadoPara || ""),
          atualizadoEm: String(item.atualizadoEm || ""),
          responsavel: String(item.responsavel || "")
        };
        data.computadoresAntigos.unshift(newItem);
        await redisCommand(cfg, ["SET", REDIS_KEY, JSON.stringify(data)]);
        return res.status(200).json({ ok: true, item: newItem });
      }

      if (!type || !id || !patch || typeof patch !== "object") {
        return res.status(400).json({ error: "Payload inválido" });
      }

      const data = await getOrInitData(cfg);
      const listKey = type === "sessoes" ? "computadoresAntigos" : "inventario";
      const list = data[listKey];
      if (!Array.isArray(list)) {
        return res.status(400).json({ error: "Tipo inválido" });
      }

      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) {
        return res.status(404).json({ error: "Item não encontrado" });
      }

      const allowed = [
        "status",
        "maquinas",
        "trocasConcluidas",
        "sessaoConcluida",
        "atualizacaoConcluida",
        "trocaFeita",
        "atualizacaoFeita",
        "responsavel",
        "observacao",
        "agendadoPara",
        "atualizadoEm"
      ];
      for (const key of allowed) {
        if (Object.prototype.hasOwnProperty.call(patch, key)) {
          list[idx][key] = patch[key];
        }
      }

      await redisCommand(cfg, ["SET", REDIS_KEY, JSON.stringify(data)]);
      return res.status(200).json({ ok: true, item: list[idx] });
    }

    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      if (!body || !Array.isArray(body.computadoresAntigos) || !Array.isArray(body.inventario)) {
        return res.status(400).json({ error: "Estrutura inválida" });
      }
      await redisCommand(cfg, ["SET", REDIS_KEY, JSON.stringify(body)]);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: "Método não permitido" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Erro interno" });
  }
};
