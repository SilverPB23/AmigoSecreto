(() => {
  "use strict";

  const CHAVE = "amigo-secreto-v1";
  const LIMITE = 20;
  const $ = id => document.getElementById(id);
  const tela = {
    configuracao: $("tela-configuracao"), passagem: $("tela-passagem"),
    revelacao: $("tela-revelacao"), final: $("tela-final")
  };
  let estado = carregar() || { participantes: ["", "", ""], sorteados: null, vez: 0, fase: "configuracao" };

  function carregar() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE));
      if (!salvo || !Array.isArray(salvo.participantes)) return null;
      if (salvo.fase !== "configuracao" && (!Array.isArray(salvo.sorteados) || salvo.sorteados.length !== salvo.participantes.length)) return null;
      return salvo;
    } catch { return null; }
  }

  function guardar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); }
    catch { /* o sorteio continua nesta sessão se o navegador bloquear armazenamento */ }
  }

  function mostrar(nome) {
    Object.entries(tela).forEach(([chave, elemento]) => { elemento.hidden = chave !== nome; });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderizarParticipantes() {
    const lista = $("lista-participantes");
    lista.replaceChildren();
    estado.participantes.forEach((nome, indice) => {
      const linha = document.createElement("div");
      linha.className = "linha-participante";
      const numero = document.createElement("span");
      numero.className = "numero-participante";
      numero.textContent = String(indice + 1).padStart(2, "0");
      numero.setAttribute("aria-hidden", "true");
      const campo = document.createElement("input");
      campo.type = "text";
      campo.name = "participante";
      campo.autocomplete = "off";
      campo.maxLength = 40;
      campo.placeholder = `Nome da pessoa ${indice + 1}`;
      campo.setAttribute("aria-label", `Nome da pessoa ${indice + 1}`);
      campo.value = nome;
      campo.addEventListener("input", () => {
        estado.participantes[indice] = campo.value;
        limparErro();
        guardar();
      });
      linha.append(numero, campo);
      if (estado.participantes.length > 3) {
        const remover = document.createElement("button");
        remover.type = "button";
        remover.className = "remover";
        remover.textContent = "×";
        remover.setAttribute("aria-label", `Remover pessoa ${indice + 1}`);
        remover.addEventListener("click", () => {
          estado.participantes.splice(indice, 1);
          renderizarParticipantes(); guardar();
        });
        linha.append(remover);
      }
      lista.append(linha);
    });
    $("adicionar").disabled = estado.participantes.length >= LIMITE;
  }

  function limparErro() {
    const erro = $("erro-configuracao");
    erro.hidden = true;
    erro.textContent = "";
  }

  function validar() {
    const nomes = estado.participantes.map(nome => nome.trim());
    const erro = $("erro-configuracao");
    if (nomes.some(nome => !nome)) erro.textContent = "Preencha o nome de todas as pessoas.";
    else if (nomes.some(nome => nome.length < 2)) erro.textContent = "Use pelo menos 2 letras em cada nome.";
    else if (new Set(nomes.map(nome => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR"))).size !== nomes.length) erro.textContent = "Cada pessoa precisa ter um nome diferente.";
    else return nomes;
    erro.hidden = false;
    return null;
  }

  function criarSorteio(total) {
    const ordem = Array.from({ length: total }, (_, i) => i);
    for (let i = ordem.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
    }
    const deslocamento = 1 + Math.floor(Math.random() * (total - 1));
    const sorteados = Array(total);
    ordem.forEach((doador, posicao) => { sorteados[doador] = ordem[(posicao + deslocamento) % total]; });
    return sorteados;
  }

  function atualizarPassagem() {
    const total = estado.participantes.length;
    if (estado.vez >= total) {
      estado.fase = "final"; guardar(); mostrar("final"); return;
    }
    $("nome-vez").textContent = estado.participantes[estado.vez];
    $("contador").textContent = `Pessoa ${estado.vez + 1} de ${total}`;
    $("progresso-preenchido").style.width = `${(estado.vez / total) * 100}%`;
    mostrar("passagem");
  }

  function restaurarTela() {
    renderizarParticipantes();
    if (estado.fase === "passagem") atualizarPassagem();
    else if (estado.fase === "revelacao") revelar();
    else if (estado.fase === "final") mostrar("final");
    else mostrar("configuracao");
  }

  function revelar() {
    const indice = estado.sorteados[estado.vez];
    $("nome-sorteado").textContent = estado.participantes[indice];
    mostrar("revelacao");
  }

  $("adicionar").addEventListener("click", () => {
    if (estado.participantes.length >= LIMITE) return;
    estado.participantes.push("");
    renderizarParticipantes(); guardar();
    $("lista-participantes").lastElementChild.querySelector("input").focus();
  });

  $("form-participantes").addEventListener("submit", evento => {
    evento.preventDefault();
    const nomes = validar();
    if (!nomes) return;
    estado.participantes = nomes;
    estado.sorteados = criarSorteio(nomes.length);
    estado.vez = 0;
    estado.fase = "passagem";
    guardar();
    atualizarPassagem();
  });

  $("mostrar-presente").addEventListener("click", () => {
    estado.fase = "revelacao"; guardar(); revelar();
  });

  $("fechar-revelacao").addEventListener("click", () => {
    estado.vez += 1;
    estado.fase = "passagem";
    guardar();
    atualizarPassagem();
  });

  $("novo-sorteio").addEventListener("click", () => {
    if (!window.confirm("Começar um novo sorteio? Os nomes atuais serão mantidos e os resultados anteriores apagados.")) return;
    estado.sorteados = null;
    estado.vez = 0;
    estado.fase = "configuracao";
    guardar();
    renderizarParticipantes();
    mostrar("configuracao");
  });

  restaurarTela();
})();
