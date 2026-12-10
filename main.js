(() => {
  "use strict";

  const CHAVE = "amigo-secreto-familia-v2";
  const MINIMO = 3, LIMITE = 20, TEMPO_SEGURAR = 1500;
  const CORES = ["#4cc76a", "#5aaef2", "#f58fbb", "#e5484d", "#ffc857", "#a98bf0", "#ff9a4d", "#3fd0c9"];
  const $ = id => document.getElementById(id);
  const reduzirMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const telas = { inicio: $("tela-inicial"), edicao: $("tela-edicao"), presente: $("tela-presente"), final: $("tela-final") };
  const padrao = () => ({ nome: "", cor: CORES[0], foto: "" });

  function estadoInicial() {
    const nomes = ["Pessoa 1", "Pessoa 2", "Pessoa 3", "Pessoa 4", "Pessoa 5"];
    return { participantes: nomes.map((nome, i) => ({ nome, cor: CORES[i % CORES.length], foto: "" })), ordem: null, sorteados: null, vez: 0, revelou: false, fase: "inicio" };
  }

  function carregar() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE));
      if (!salvo || !Array.isArray(salvo.participantes) || salvo.participantes.length < MINIMO || salvo.participantes.length > LIMITE) return estadoInicial();
      const participantes = salvo.participantes.map((p, i) => ({ nome: String(p.nome || ""), cor: CORES.includes(p.cor) ? p.cor : CORES[i % CORES.length], foto: typeof p.foto === "string" ? p.foto : "" }));
      const total = participantes.length;
      const sorteioValido = Array.isArray(salvo.ordem) && salvo.ordem.length === total && Array.isArray(salvo.sorteados) && salvo.sorteados.length === total;
      if (salvo.fase !== "inicio" && !sorteioValido) return { ...estadoInicial(), participantes };
      return { ...salvo, participantes, fase: ["inicio", "presente", "final"].includes(salvo.fase) ? salvo.fase : "inicio", ordem: sorteioValido ? salvo.ordem : null, sorteados: sorteioValido ? salvo.sorteados : null, vez: Math.max(0, Math.min(Number(salvo.vez) || 0, total)), revelou: Boolean(salvo.revelou) };
    } catch { return estadoInicial(); }
  }

  let estado = carregar();
  let inicio = null, quadro = 0, ultimoSom = 0, fechando = false, prontoFechar = false, cliqueComecouAberto = false, houveSegurada = false, audio, saida;
  const esperas = [];

  function guardar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); }
    catch { /* O sorteio continua nesta sessão se o navegador bloquear o armazenamento. */ }
  }

  function mostrar(nome) {
    Object.entries(telas).forEach(([chave, elemento]) => { elemento.hidden = chave !== nome; });
    document.body.classList.toggle("luzes-finais", nome === "final");
    if (nome === "presente" || nome === "final") atualizarProgresso();
    window.scrollTo({ top: 0, behavior: reduzirMovimento ? "auto" : "smooth" });
  }

  function atualizarProgresso() {
    const total = estado.participantes.length;
    const atual = Math.min(estado.vez, total - 1);
    $("progresso-topo").replaceChildren(...Array.from({ length: total }, (_, i) => {
      const lampada = document.createElement("i");
      if (i < estado.vez) lampada.className = "concluido";
      else if (i === atual && estado.fase === "presente") lampada.className = "atual";
      return lampada;
    }));
  }

  function nomeCurto(nome) { return (nome.trim().match(/[\p{L}\p{N}]/u) || ["?"])[0].toLocaleUpperCase("pt-BR"); }

  function avatar(participante, classe) {
    const elemento = document.createElement("div");
    elemento.className = classe;
    elemento.style.setProperty("--cor-globo", participante.cor);
    const inicial = document.createElement("span");
    inicial.className = "inicial-globo";
    inicial.textContent = nomeCurto(participante.nome);
    elemento.append(inicial);
    if (participante.foto) {
      const imagem = document.createElement("img");
      imagem.src = participante.foto;
      imagem.alt = "";
      elemento.append(imagem);
      inicial.hidden = true;
    }
    return elemento;
  }

  function renderizarGlobos(indices = estado.participantes.map((_, i) => i), animar = false) {
    const painel = $("globos");
    painel.classList.toggle("ordenando", animar);
    painel.classList.toggle("ordenado", Boolean(estado.ordem));
    painel.replaceChildren();
    indices.forEach((indice, posicao) => {
      const pessoa = estado.participantes[indice];
      const globo = document.createElement("button");
      globo.type = "button";
      globo.className = "globo";
      globo.style.setProperty("--cor-globo", pessoa.cor);
      globo.style.setProperty("--salto", `${Math.round((Math.random() - .5) * 150)}px`);
      globo.style.setProperty("--atraso", `${posicao * 65}ms`);
      globo.setAttribute("aria-label", `Globo de ${pessoa.nome}`);
      const cordao = document.createElement("span"); cordao.className = "cordao"; cordao.setAttribute("aria-hidden", "true");
      const esfera = avatar(pessoa, "esfera"); esfera.setAttribute("aria-hidden", "true");
      const nome = document.createElement("span"); nome.className = "nome-globo"; nome.textContent = pessoa.nome;
      const numero = document.createElement("span"); numero.className = "numero-globo"; numero.textContent = String(estado.ordem ? estado.ordem.indexOf(indice) + 1 : posicao + 1); numero.setAttribute("aria-hidden", "true");
      globo.append(cordao, esfera, nome, numero);
      globo.addEventListener("click", () => balancar(painel, globo));
      painel.append(globo);
    });
  }

  function balancar(painel, globo) {
    if (reduzirMovimento || !globo.animate) return;
    const globos = [...painel.querySelectorAll(".globo")];
    const alvo = globos.indexOf(globo);
    globos.forEach((item, i) => {
      const forca = i === alvo ? 1 : Math.max(.18, .43 - Math.abs(i - alvo) * .11);
      const esfera = item.querySelector(".esfera");
      esfera.animate([
        { transform: "rotate(0deg)" }, { transform: `rotate(${13 * forca}deg)` },
        { transform: `rotate(${-10 * forca}deg)` }, { transform: `rotate(${6 * forca}deg)` },
        { transform: "rotate(0deg)" }
      ], { duration: 1200, easing: "cubic-bezier(.22,.7,.25,1)", fill: "none" });
      esfera.animate([{ boxShadow: "0 0 0 0 transparent" }, { boxShadow: `0 0 24px 7px ${item.style.getPropertyValue("--cor-globo")}88` }, { boxShadow: "0 0 0 0 transparent" }], { duration: 900, easing: "ease-out" });
    });
  }

  function renderizarEdicao() {
    const lista = $("lista-participantes"); lista.replaceChildren();
    estado.participantes.forEach((pessoa, indice) => {
      const linha = document.createElement("div"); linha.className = "linha-participante";
      const numero = document.createElement("span"); numero.className = "numero"; numero.textContent = String(indice + 1).padStart(2, "0");
      const campo = document.createElement("input"); campo.type = "text"; campo.maxLength = 40; campo.autocomplete = "off"; campo.value = pessoa.nome; campo.placeholder = `Nome da pessoa ${indice + 1}`; campo.setAttribute("aria-label", `Nome da pessoa ${indice + 1}`);
      campo.addEventListener("input", () => { pessoa.nome = campo.value; });
      const foto = document.createElement("input"); foto.type = "file"; foto.accept = "image/*"; foto.setAttribute("aria-label", `Escolher foto para ${pessoa.nome || `pessoa ${indice + 1}`}`);
      const label = document.createElement("label"); label.className = "foto-label"; label.title = "Adicionar foto"; label.textContent = pessoa.foto ? "" : "＋";
      if (pessoa.foto) { const thumb = document.createElement("img"); thumb.src = pessoa.foto; thumb.alt = ""; label.append(thumb); }
      label.append(foto);
      foto.addEventListener("change", () => comprimirFoto(foto.files[0]).then(src => { if (src) { pessoa.foto = src; renderizarEdicao(); } }).catch(() => mostrarErro("Não foi possível carregar essa imagem.")));
      linha.append(numero, campo, label);
      if (estado.participantes.length > MINIMO) {
        const remover = document.createElement("button"); remover.type = "button"; remover.className = "remover"; remover.textContent = "×"; remover.setAttribute("aria-label", `Remover ${pessoa.nome || `pessoa ${indice + 1}`}`);
        remover.addEventListener("click", () => { estado.participantes.splice(indice, 1); renderizarEdicao(); });
        linha.append(remover);
      }
      lista.append(linha);
    });
    $("adicionar").disabled = estado.participantes.length >= LIMITE;
  }

  function comprimirFoto(arquivo) {
    return new Promise((resolve, reject) => {
      if (!arquivo) return resolve("");
      if (!arquivo.type.startsWith("image/")) return reject(new Error("arquivo inválido"));
      const leitor = new FileReader();
      leitor.onerror = () => reject(new Error("leitura falhou"));
      leitor.onload = () => {
        const imagem = new Image();
        imagem.onerror = () => reject(new Error("imagem inválida"));
        imagem.onload = () => {
          const escala = Math.min(1, 320 / Math.max(imagem.naturalWidth, imagem.naturalHeight));
          const tela = document.createElement("canvas"); tela.width = Math.round(imagem.naturalWidth * escala); tela.height = Math.round(imagem.naturalHeight * escala);
          tela.getContext("2d").drawImage(imagem, 0, 0, tela.width, tela.height);
          resolve(tela.toDataURL("image/jpeg", .78));
        };
        imagem.src = leitor.result;
      };
      leitor.readAsDataURL(arquivo);
    });
  }

  function validar() {
    const nomes = estado.participantes.map(p => p.nome.trim());
    if (nomes.length < MINIMO) return "Adicione pelo menos 3 pessoas.";
    if (nomes.some(nome => !nome)) return "Preencha o nome de todas as pessoas.";
    if (nomes.some(nome => nome.length < 2)) return "Use pelo menos 2 letras em cada nome.";
    const normalizados = nomes.map(nome => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR"));
    if (new Set(normalizados).size !== nomes.length) return "Cada pessoa precisa ter um nome diferente.";
    estado.participantes.forEach((pessoa, i) => { pessoa.nome = nomes[i]; pessoa.cor = CORES[i % CORES.length]; });
    return "";
  }

  function mostrarErro(texto) { $("erro").textContent = texto; $("erro").hidden = !texto; }

  function embaralhar(lista) {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [copia[i], copia[j]] = [copia[j], copia[i]]; }
    return copia;
  }

  function sortearSemAutoatribuir(total) {
    const ordem = embaralhar(Array.from({ length: total }, (_, i) => i));
    const deslocamento = 1 + Math.floor(Math.random() * (total - 1));
    const sorteados = Array(total);
    ordem.forEach((doador, posicao) => { sorteados[doador] = ordem[(posicao + deslocamento) % total]; });
    return sorteados;
  }

  function sortearOrdem() {
    const erro = validar();
    if (erro) { mostrarErro(erro); return; }
    mostrarErro("");
    estado.ordem = embaralhar(estado.participantes.map((_, i) => i));
    estado.sorteados = sortearSemAutoatribuir(estado.participantes.length);
    estado.vez = 0; estado.revelou = false; estado.fase = "presente"; guardar();
    $("sortear-ordem").disabled = true;
    $("sortear-ordem").textContent = "Embaralhando...";
    renderizarGlobos(estado.participantes.map((_, i) => i), true);
    setTimeout(() => {
      renderizarGlobos(estado.ordem);
      $("globos").classList.add("ordenado");
      setTimeout(() => { $("sortear-ordem").disabled = false; $("sortear-ordem").textContent = "Sortear a ordem"; atualizarPresente(); mostrar("presente"); }, reduzirMovimento ? 0 : 650);
    }, reduzirMovimento ? 0 : 720);
  }

  function atualizarPresente() {
    const doadorIndice = estado.ordem[estado.vez];
    const pessoa = estado.participantes[doadorIndice];
    const sorteado = estado.participantes[estado.sorteados[doadorIndice]];
    $("nome-da-vez").textContent = pessoa.nome;
    $("indicador-vez").textContent = `PESSOA ${estado.vez + 1} DE ${estado.participantes.length}`;
    $("titulo-presente").textContent = `${pessoa.nome}, seu presente chegou`;
    document.documentElement.style.setProperty("--cor-vez", pessoa.cor);
    document.documentElement.style.setProperty("--cor-sorteado", sorteado.cor);
    $("nome-sorteado").textContent = sorteado.nome;
    const avatarSorteado = $("avatar-sorteado"); avatarSorteado.replaceChildren();
    const inicial = document.createElement("span"); inicial.textContent = nomeCurto(sorteado.nome); avatarSorteado.append(inicial);
    if (sorteado.foto) { const img = document.createElement("img"); img.src = sorteado.foto; img.alt = `Foto de ${sorteado.nome}`; avatarSorteado.append(img); }
    $("dica").innerHTML = `Passe o celular para <strong id="nome-da-vez"></strong>.<br>Segure o botão para abrir o presente.`;
    $("dica").querySelector("strong").textContent = pessoa.nome;
    $("progresso-topo").setAttribute("aria-label", `Pessoa ${estado.vez + 1} de ${estado.participantes.length}`);
    atualizarProgresso();
    reiniciarPresente();
    if (estado.revelou) revelarSemAnimacao();
  }

  function reiniciarPresente() {
    esperas.splice(0).forEach(clearTimeout);
    const palco = $("palco"), botao = $("botao-presente");
    palco.classList.remove("aberto", "subiu", "virou");
    palco.style.setProperty("--progresso", 0); botao.style.setProperty("--progresso", 0);
    $("presente").style.transform = "";
    botao.disabled = false; botao.querySelector("span").textContent = "Segure para abrir";
    prontoFechar = false; inicio = null;
    $("dica").innerHTML = `Passe o celular para <strong></strong>.<br>Segure o botão para abrir o presente.`;
    $("dica").querySelector("strong").textContent = estado.participantes[estado.ordem[estado.vez]].nome;
  }

  function revelarSemAnimacao() {
    $("palco").classList.add("aberto", "subiu", "virou");
    $("botao-presente").querySelector("span").textContent = "Fechar presente";
    prontoFechar = true;
  }

  function sons() {
    if (!audio) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio = new AC(); saida = audio.createGain(); saida.gain.value = $("som").getAttribute("aria-pressed") === "true" ? 0 : .55; saida.connect(audio.destination);
    }
    if (audio.state === "suspended") audio.resume();
  }

  function nota(freq, atraso = 0, duracao = .16, volume = .08, tipo = "sine") {
    if (!audio || !saida) return;
    const t = audio.currentTime + atraso, oscilador = audio.createOscillator(), ganho = audio.createGain();
    oscilador.type = tipo; oscilador.frequency.setValueAtTime(freq, t);
    ganho.gain.setValueAtTime(.0001, t); ganho.gain.exponentialRampToValueAtTime(volume, t + .012); ganho.gain.exponentialRampToValueAtTime(.0001, t + duracao);
    oscilador.connect(ganho).connect(saida); oscilador.start(t); oscilador.stop(t + duracao + .03);
  }

  function somChacoalho(p) { nota(180 + p * 470, 0, .08, .035 + p * .045, "triangle"); }
  function somAbertura() { nota(165, 0, .2, .22, "square"); nota(330, .04, .22, .12, "triangle"); }
  function somSininho() { [1319,1568,2093,2637].forEach((f,i) => { nota(f, i * .11, .65, .1); nota(f * 2.01, i * .11, .32, .035); }); }

  const raiz = document.documentElement.style;
  function progresso(p) { $("botao-presente").style.setProperty("--progresso", p); $("palco").style.setProperty("--progresso", p); }

  function iniciarSegurada() {
    if (inicio !== null || estado.revelou || fechando) return;
    sons(); inicio = performance.now(); quadro = requestAnimationFrame(tremer);
  }

  function tremer(agora) {
    if (inicio === null) return;
    const p = Math.min((agora - inicio) / TEMPO_SEGURAR, 1);
    progresso(p);
    if (!reduzirMovimento) $("presente").style.transform = `rotate(${Math.sin(agora / 28) * p * 6}deg) scale(${1 + p * .06})`;
    if (agora - ultimoSom > 220 - p * 140) { somChacoalho(p); ultimoSom = agora; }
    if (p < 1) quadro = requestAnimationFrame(tremer); else abrirPresente();
  }

  function soltar() {
    if (inicio === null || estado.revelou) return;
    cancelAnimationFrame(quadro); inicio = null; progresso(0); $("presente").style.transform = "";
  }

  function abrirPresente() {
    estado.revelou = true; estado.fase = "presente"; guardar(); inicio = null;
    $("presente").style.transform = "";
    $("palco").classList.add("aberto"); somAbertura();
    if (navigator.vibrate) navigator.vibrate(55);
    $("botao-presente").disabled = true; $("dica").textContent = "O segredo é só seu. Guarde com carinho!";
    if (reduzirMovimento) {
      $("palco").classList.add("subiu", "virou"); somSininho();
      $("botao-presente").disabled = false; progresso(0); $("botao-presente").querySelector("span").textContent = "Fechar presente"; prontoFechar = true;
      return;
    }
    esperas.push(setTimeout(() => $("palco").classList.add("subiu"), 350));
    esperas.push(setTimeout(() => { $("palco").classList.add("virou"); somSininho(); confete(); }, 1100));
    esperas.push(setTimeout(() => { $("botao-presente").disabled = false; progresso(0); $("botao-presente").querySelector("span").textContent = "Fechar presente"; prontoFechar = true; }, 1900));
  }

  function confete() {
    if (reduzirMovimento) return;
    for (let i = 0; i < 50; i++) {
      const pedaco = document.createElement("i"); pedaco.className = "confete"; pedaco.style.background = CORES[i % 5]; pedaco.style.left = "50%"; pedaco.style.top = "45%"; document.body.append(pedaco);
      const x = (Math.random() - .5) * 360, cima = -70 - Math.random() * 230;
      pedaco.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: `translate(${x * .7}px,${cima}px) rotate(300deg)`, opacity: 1, offset: .36 }, { transform: `translate(${x}px,380px) rotate(800deg)`, opacity: 0 }], { duration: 1450 + Math.random() * 250, easing: "ease-out", fill: "forwards" }).onfinish = () => pedaco.remove();
    }
  }

  function fecharPresente() {
    if (!prontoFechar || fechando) return;
    fechando = true; prontoFechar = false;
    $("botao-presente").disabled = true; $("botao-presente").querySelector("span").textContent = "Fechando...";
    $("palco").classList.remove("virou");
    setTimeout(() => $("palco").classList.remove("subiu"), 120);
    setTimeout(() => $("palco").classList.remove("aberto"), 550);
    setTimeout(passarCelular, 790);
  }

  function passarCelular() {
    estado.vez += 1; estado.revelou = false;
    if (estado.vez >= estado.participantes.length) estado.fase = "final";
    guardar();
    const cortina = $("cortina"); cortina.classList.remove("abrindo"); cortina.classList.add("cobrindo"); cortina.style.visibility = "visible";
    setTimeout(() => {
      fechando = false;
      if (estado.fase === "final") mostrar("final");
      else { atualizarPresente(); mostrar("presente"); }
      cortina.classList.remove("cobrindo"); cortina.classList.add("abrindo");
      setTimeout(() => { cortina.classList.remove("abrindo"); cortina.style.visibility = "hidden"; }, reduzirMovimento ? 0 : 440);
    }, reduzirMovimento ? 0 : 430);
  }

  function restaurar() {
    renderizarGlobos(estado.ordem || undefined);
    renderizarEdicao();
    if (estado.fase === "presente" && estado.ordem && estado.sorteados) { atualizarPresente(); mostrar("presente"); }
    else if (estado.fase === "final") { mostrar("final"); atualizarProgresso(); }
    else { estado.fase = "inicio"; mostrar("inicio"); atualizarProgresso(); }
  }

  function montarLampadas() {
    const cores = ["#ffc857", "#e5484d", "#5aaef2", "#f58fbb", "#4cc76a"];
    $("festao").replaceChildren(...Array.from({ length: 10 }, (_, i) => {
      const lampada = document.createElement("i"); lampada.style.setProperty("--lampada", cores[i % cores.length]); lampada.style.setProperty("--atraso", `${i * .18}s`); return lampada;
    }));
  }

  $("editar-nomes").addEventListener("click", () => { sons(); renderizarEdicao(); mostrar("edicao"); });
  $("voltar-inicio").addEventListener("click", () => { mostrar("inicio"); });
  $("adicionar").addEventListener("click", () => { if (estado.participantes.length >= LIMITE) return; estado.participantes.push({ ...padrao(), cor: CORES[estado.participantes.length % CORES.length] }); renderizarEdicao(); $("lista-participantes").lastElementChild.querySelector('input[type="text"]').focus(); });
  $("salvar-participantes").addEventListener("click", () => { const erro = validar(); if (erro) { $("titulo-edicao").textContent = erro; return; } estado.ordem = null; estado.sorteados = null; estado.vez = 0; estado.revelou = false; estado.fase = "inicio"; guardar(); renderizarGlobos(); $("titulo-edicao").textContent = "Quem vai participar?"; mostrar("inicio"); });
  $("sortear-ordem").addEventListener("click", () => { sons(); sortearOrdem(); });
  $("novo-sorteio").addEventListener("click", () => { estado.ordem = null; estado.sorteados = null; estado.vez = 0; estado.revelou = false; estado.fase = "inicio"; guardar(); renderizarGlobos(); atualizarProgresso(); mostrar("inicio"); });
  $("som").addEventListener("click", evento => { sons(); const mudo = evento.currentTarget.getAttribute("aria-pressed") !== "true"; evento.currentTarget.setAttribute("aria-pressed", String(mudo)); evento.currentTarget.setAttribute("aria-label", mudo ? "Ativar sons" : "Silenciar sons"); evento.currentTarget.querySelector("span").textContent = mudo ? "Som desligado" : "Som ligado"; if (saida) saida.gain.setTargetAtTime(mudo ? 0 : .55, audio.currentTime, .025); });

  const botao = $("botao-presente");
  botao.addEventListener("pointerdown", evento => { cliqueComecouAberto = estado.revelou; houveSegurada = !estado.revelou; if (estado.revelou) return; evento.preventDefault(); botao.setPointerCapture(evento.pointerId); iniciarSegurada(); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(tipo => botao.addEventListener(tipo, soltar));
  botao.addEventListener("click", evento => { if (estado.revelou && prontoFechar && (cliqueComecouAberto || (evento.detail === 0 && !houveSegurada))) fecharPresente(); cliqueComecouAberto = false; houveSegurada = false; });
  botao.addEventListener("keydown", evento => { if (evento.key === " " || evento.key === "Enter") { cliqueComecouAberto = estado.revelou; houveSegurada = !estado.revelou; if (!estado.revelou) { evento.preventDefault(); if (!evento.repeat) iniciarSegurada(); } } });
  botao.addEventListener("keyup", evento => { if (evento.key === " " || evento.key === "Enter") soltar(); });
  botao.addEventListener("contextmenu", evento => evento.preventDefault());

  function iniciarNeve() {
    const tela = $("neve"), contexto = tela.getContext("2d");
    if (!contexto || reduzirMovimento) return;
    let largura = 0, altura = 0, quadroNeve = 0;
    const flocos = Array.from({ length: 70 }, (_, i) => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 1 + (i % 3), fase: Math.random() * Math.PI * 2 }));
    function ajustar() { largura = tela.width = innerWidth; altura = tela.height = innerHeight; }
    function animar(agora) {
      if (document.hidden) { quadroNeve = 0; return; }
      contexto.clearRect(0, 0, largura, altura);
      for (const floco of flocos) {
        floco.y += floco.r * .72; floco.x += Math.sin(agora / 1200 + floco.fase) * floco.r * .18;
        if (floco.y > altura + 4) { floco.y = -4; floco.x = Math.random() * largura; }
        contexto.globalAlpha = .2 + floco.r * .15; contexto.fillStyle = "#fff"; contexto.beginPath(); contexto.arc(floco.x, floco.y, floco.r, 0, Math.PI * 2); contexto.fill();
      }
      quadroNeve = requestAnimationFrame(animar);
    }
    ajustar(); addEventListener("resize", ajustar);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !quadroNeve) quadroNeve = requestAnimationFrame(animar); });
    quadroNeve = requestAnimationFrame(animar);
  }

  montarLampadas(); restaurar(); iniciarNeve();
})();
