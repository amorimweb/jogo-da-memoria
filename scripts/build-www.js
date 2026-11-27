// Copies the static site into www/ (Capacitor's webDir), excluding
// tooling/build folders so `cap sync` doesn't recurse into itself.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dest = path.join(root, "www");

const EXCLUDE = new Set([
  "www", "ios", "android", "node_modules", ".git", ".claude",
  "scripts", "resources", "package.json", "package-lock.json",
  "capacitor.config.json", "codemagic.yaml", "vercel.json",
  ".gitignore", "README.md"
]);

function copyRecursive(src, dst) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dst, entry));
    }
  } else {
    fs.copyFileSync(src, dst);
  }
}

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });

for (const entry of fs.readdirSync(root)) {
  if (EXCLUDE.has(entry)) continue;
  copyRecursive(path.join(root, entry), path.join(dest, entry));
}

// ---------- Ajustes só do app (iPhone/iPad): sem modo online e sem login ----------
// O site continua com as salas online; o app não carrega o Firebase nem pede conta.
function ajustar(arquivo, trocas) {
  const caminho = path.join(dest, arquivo);
  let texto = fs.readFileSync(caminho, "utf8");
  for (const [procura, troca, esperado] of trocas) {
    const achados = (texto.match(procura) || []).length;
    // Se o site mudar, a compilação falha em vez de levar o modo online para o app.
    if (achados !== esperado) {
      throw new Error(`${arquivo}: esperava ${esperado} ocorrência(s) de ${procura}, achei ${achados}`);
    }
    texto = texto.replace(procura, troca);
  }
  fs.writeFileSync(caminho, texto);
}

for (const jogo of ["memoria", "trilha"]) {
  ajustar(`${jogo}/index.html`, [
    [/<script src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+"><\/script>\r?\n?/g, "", 3],
    [/<script src="\.\.\/shared\/firebase-config\.js"><\/script>\r?\n?/g, "", 1],
    [/id="mode-online">/g, 'id="mode-online" style="display:none">', 1],
  ]);
}
ajustar("index.html", [[/👥 Local ou 🌐 Online/g, "👥 Local", 2]]);

// Os jogos continuam encontrando estes nomes, mas nada é enviado para fora do aparelho.
fs.writeFileSync(path.join(dest, "shared", "online.js"), `/* No app não há modo online. */
const GoogleAuth = { currentUser: null, init() {}, async signIn() {}, async signOut() {} };
const OnlineRoom = {
  roomId: null,
  async create() { throw new Error("Modo online indisponível."); },
  async join() { throw new Error("Modo online indisponível."); },
  onChange() {}, async update() {}, async set() {}, leave() {}, trackPresence() {},
};
function getPlayerId() { return "local"; }
`);
fs.rmSync(path.join(dest, "shared", "firebase-config.js"));

console.log("www/ built from site sources.");
