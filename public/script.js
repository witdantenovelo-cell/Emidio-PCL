    /* --- Timeline interativo (conteúdo ilustrativo) --- */
const timelineData = {
  1960: 'Início da produção em massa de plásticos — uso doméstico e industrial cresce.',
  1970: 'Aumento do despejo de resíduos; primeiras campanhas de conscientização ambiental.',
  1980: 'Pesquisas mostram impactos em aves e mamíferos marinhos.',
  1990: 'Declarações internacionais começam a tratar de poluição marinha.',
  2000: 'Microplásticos passam a ser identificados em corpos d’água e sedimentos.',
  2010: 'Ações de limpeza e políticas locais se multiplicam; grandes ilhas de lixo são documentadas.',
  2020: 'Tecnologias de coleta e legislação anti-plástico avançam — foco em economia circular.',
  2030: 'Meta (ilustrativa): reduzir em grande escala o fluxo de plásticos para o oceano.'
};
const range = document.getElementById('timelineRange');
const tContent = document.getElementById('timelineContent');
if(range && tContent){
  function updateTimeline(){
    const year = range.value;
    tContent.innerHTML = `<strong>${year}</strong><p>${timelineData[year] || 'Ponto de dados ilustrativo.'}</p>`;
  }
  range.addEventListener('input', updateTimeline);
  updateTimeline();
}

/* --- Galeria / Lightbox --- */
const gallery = document.getElementById('gallery');
if(gallery){
  gallery.querySelectorAll('img').forEach(img => {
    img.addEventListener('click', () => {
      const lb = document.getElementById('lightbox');
      const lbImg = document.getElementById('lightboxImg');
      const lbCaption = document.getElementById('lightboxCaption');
      lbImg.src = img.src;
      lbImg.alt = img.alt || '';
      lbCaption.textContent = img.dataset.caption || img.alt || '';
      openModal('lightbox');
    });
  });
}

/* --- Copiar link / compartilhar --- */
function copyShare(){
  const text = location.href;
  navigator.clipboard?.writeText(text).then(()=> alert('Link copiado para área de transferência!'), ()=> alert('Não foi possível copiar o link.'));
}

/* --- Pequenas proteções / inicialização --- */
/* garante que elementos que não existam não gerem erro em navegadores antigos */
(function init(){
  // define comportamento de fechamento se clicar fora do modal
  ['iaModal','chatModal','lightbox'].forEach(id => {
    const el = document.getElementById(id);
    if(!el) return;
    el.addEventListener('click', (e) => { if(e.target === el) closeModal(id); });
  });
})();

// ----------------- Chatbot -----------------
function abrirChatbot() {
  const chatbot = document.getElementById("meu-chatbot");
  chatbot.style.display = chatbot.style.display === "none" ? "block" : "none";
}

// ----------------- Variáveis globais -----------------
let stream = null;
let modelosCarregados = false;

// Elementos DOM
const abrirIA = document.getElementById('abrirIA');
const cameraModal = document.getElementById('cameraModal');
const fecharModal = document.getElementById('fecharModal');
const video = document.getElementById('video');
const tirarFoto = document.getElementById('tirarFoto');
const fotoCanvas = document.getElementById('fotoCanvas');
const modalStatus = document.getElementById('modalStatus');

// ----------------- Carregar modelos -----------------
async function carregarModelos() {
  if (modelosCarregados) return;
  modalStatus.innerText = 'Carregando modelos...';
  try {
    await faceapi.nets.tinyFaceDetector.loadFromUri('/models');
    await faceapi.nets.faceExpressionNet.loadFromUri('/models');
    modelosCarregados = true;
    modalStatus.innerText = 'Modelos carregados.';
  } catch (err) {
    console.error('Erro carregando modelos:', err);
    modalStatus.innerText = 'Erro ao carregar modelos. Veja console.';
  }
}

// ----------------- Abrir modal e ativar câmera -----------------
abrirIA.addEventListener('click', async () => {
  cameraModal.style.display = 'flex';
  cameraModal.setAttribute('aria-hidden', 'false');
  modalStatus.innerText = 'Carregando...';
  await carregarModelos();

  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640 } });
    video.srcObject = stream;
    await video.play();
    modalStatus.innerText = 'Câmera ativa. Posicione seu rosto e clique em 📸';
  } catch (err) {
    console.error('Erro ao acessar a câmera:', err);
    modalStatus.innerText = 'Não foi possível acessar a câmera.';
  }
});

// ----------------- Fechar modal e parar câmera -----------------
fecharModal.addEventListener('click', () => {
  pararCamera();
  cameraModal.style.display = 'none';
  cameraModal.setAttribute('aria-hidden', 'true');
  modalStatus.innerText = 'Aguardando...';
});

// ----------------- Parar câmera -----------------
function pararCamera() {
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
  }
  video.srcObject = null;
}

// ----------------- Tirar foto, enviar para backend e detectar emoção -----------------
tirarFoto.addEventListener('click', async () => {
  if (!video || video.readyState < 2) {
    modalStatus.innerText = 'Vídeo não pronto. Tente novamente.';
    return;
  }

  // Desenha no canvas
  fotoCanvas.width = video.videoWidth || 640;
  fotoCanvas.height = video.videoHeight || 480;
  const ctx = fotoCanvas.getContext('2d');
  ctx.drawImage(video, 0, 0, fotoCanvas.width, fotoCanvas.height);

  modalStatus.innerText = 'Enviando foto para processamento...';

  // Para a câmera e fecha modal
  pararCamera();
  cameraModal.style.display = 'none';
  cameraModal.setAttribute('aria-hidden', 'true');

  // Converte canvas em blob para envio
  fotoCanvas.toBlob(async (blob) => {
    if (!blob) {
      modalStatus.innerText = 'Erro ao capturar a foto.';
      return;
    }

    const formData = new FormData();
    formData.append('foto', blob, 'foto.png');

    try {
      const response = await fetch(`${window.location.origin}/processar-foto`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (data.facesEncontradas === 0) {
        modalStatus.innerText = 'Nenhuma face detectada na foto.';
        return;
      }

      // Salva imagem no sessionStorage para página de resultado
      const dataUrl = fotoCanvas.toDataURL('image/png');
      sessionStorage.setItem('ultimaFoto', dataUrl);

      // Redireciona para a página resultado com emoção e confiança
      const emocao = data.emocao || 'neutral';
      const confianca = data.confianca || 0;
      window.location.href = `resultado.html?emocao=${encodeURIComponent(emocao)}&conf=${encodeURIComponent(confianca)}`;

    } catch (err) {
      modalStatus.innerText = 'Erro ao enviar foto para o servidor.';
      console.error('Erro fetch:', err);
    }
  }, 'image/png');
});

const botaoChat = document.getElementById("btnAbrirChatbot");
const dfMessenger = document.querySelector("df-messenger");


botaoChat.addEventListener("click", () => {
    dfMessenger.classList.toggle("aberto");
    dfMessenger.setAttribute("opened", dfMessenger.classList.contains("aberto"));
});