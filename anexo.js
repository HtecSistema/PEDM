const URL_SHEETS = "https://script.google.com/macros/s/AKfycbxqDWmeLp7TmysNqNDfhyBuw-cyW-q3UiMkHBDtuwih2VRDbJtY1W7cAtrbeEd48sRbEQ/exec";
const URL_IGREJAS = "https://script.google.com/macros/s/AKfycbxLXw-nu5oXXtjE8HKik_W_bbT9CGjTNJWw-dUm4wWYv-hjcz1dOhMHLxoUTRHGJA3D0A/exec";
const CHAVE_PEND = 'anexos_pendentes';

function aba(id,btn){
  document.querySelectorAll('.card').forEach(c=>c.classList.remove('ativo'));
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('ativo'));
  document.getElementById(id).classList.add('ativo');
  btn.classList.add('ativo');
  window.scrollTo({top:0,behavior:'smooth'});
}
function toast(msg){
  const t=document.getElementById('toast'); t.textContent=msg; t.style.display='block';
  setTimeout(()=>t.style.display='none',3000);
}
function getCampos(id){ return Array.from(document.querySelectorAll('#'+id+' input:not([id^="busca"]), #'+id+' textarea, #'+id+' select')); }
function getChave(id){ return 'anexos_'+id; }
function getSalvos(id){ try{ return JSON.parse(localStorage.getItem(getChave(id))||'[]'); }catch(e){ return []; } }
function getPendentes(){ try{ return JSON.parse(localStorage.getItem(CHAVE_PEND)||'[]'); }catch(e){ return []; } }
function setPendentes(l){ localStorage.setItem(CHAVE_PEND, JSON.stringify(l)); }
function nomeAba(id){ return id==='anexo1'?'AnexoI':id==='anexo2'?'AnexoII':'AnexoIII'; }
function gerarId(){ return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8); }

// ===== MODAL GALANTE E MODERNO - NO LUGAR DO confirm() =====
function confirmar(msg){
  return new Promise(res=>{
    const modal = document.getElementById('modalConfirm');
    document.getElementById('modalTexto').textContent = msg;
    modal.style.display = 'flex';
    const fechar = (v)=>{
      modal.style.display = 'none';
      document.getElementById('modalOk').onclick = null;
      document.getElementById('modalCancelar').onclick = null;
      res(v);
    };
    document.getElementById('modalOk').onclick = ()=>fechar(true);
    document.getElementById('modalCancelar').onclick = ()=>fechar(false);
  });
}

// ===== ENVIA 1 E ESPERA A PLANILHA CONFIRMAR =====
async function enviarUm(item){
  for(let tentativa=1; tentativa<=3; tentativa++){
    try{
      const resp = await fetch(URL_SHEETS, {
        method:'POST',
        headers:{'Content-Type':'text/plain;charset=utf-8'},
        body: JSON.stringify({aba:item.aba, valores:item.valores, id:item.id, acao:item.acao||'salvar', linha:item.linha})
      });
      const texto = await resp.text();
      let dados = {};
      try{ dados = JSON.parse(texto); }catch(e){}
      if(dados.result === 'ok' || dados.result === 'ja_salvo'){
        return true; // confirmado 100%
      }
    }catch(e){}
    if(tentativa<3) await new Promise(r=>setTimeout(r, 2000*tentativa));
  }
  return false; // não confirmou, fica no aparelho
}

async function salvar(id){
  const campos=getCampos(id);
  const valores=campos.map(c=>c.value||'');
  if(valores.join('').trim()===''){ toast('Preencha algo antes de salvar'); return; }
  const titulo = valores.find(v=>v.trim()!=='')||'Sem título';
  const item = {aba:nomeAba(id), anexo:id, titulo:titulo, data:new Date().toLocaleString('pt-BR'), valores:valores, id:gerarId(), acao:'salvar'};

  if(navigator.onLine){
    toast('⏳ Enviando, aguardando confirmação...');
    const ok = await enviarUm(item);
    if(ok){
      toast('✅ Salvo e confirmado na Base de Dados!');
      campos.forEach(c=>{ if(!c.hasAttribute('data-sync')) c.value=''; });
      return;
    }
    toast('⚠️ Não confirmou, ficou salvo no aparelho');
  }

  // Offline ou sem confirmação: fica no aparelho
  const lista=getSalvos(id);
  lista.unshift(item);
  localStorage.setItem(getChave(id), JSON.stringify(lista));
  const pend=getPendentes();
  pend.push(item);
  setPendentes(pend);
  toast('📱 Sem internet - Salvo só no celular, vai sincronizar depois');
  listar(id);
  verificarPendentes();
}
async function limparAnexo(id){
  const ok = await confirmar('Limpar só este anexo?');
  if(!ok) return;
  // Limpa TUDO, inclusive congregação, dirigente, departamento e coordenador
  getCampos(id).forEach(c=>{ c.value=''; });
  document.querySelectorAll('[data-sync]').forEach(c=>{ c.value=''; });
  try{ localStorage.removeItem('admip_ident'); }catch(e){}
  toast('🧹 Anexo limpo');
}
function togglePesquisa(id){
  const box=document.getElementById('pesq-'+id);
  box.classList.toggle('mostrar');
  if(box.classList.contains('mostrar')) listar(id);
}
function listar(id){
  const termo=(document.getElementById('busca-'+id).value||'').toLowerCase();
  const lista=getSalvos(id);
  const div=document.getElementById('lista-'+id);
  const filtrada=lista.filter(it=> (it.titulo+' '+it.data+' '+it.valores.join(' ')).toLowerCase().includes(termo));
  if(!filtrada.length){ div.innerHTML='<div class="vazio">Nenhum salvo no celular. Já foi sincronizado.</div>'; return; }
  div.innerHTML='';
  filtrada.forEach(it=>{
    const idx=lista.indexOf(it);
    const d=document.createElement('div'); d.className='item-salvo';
    const status = it.confirmado ? '✅ Confirmado' : '⏳ Pendente';
    d.innerHTML=`<b>${it.titulo}</b><span>Salvo em ${it.data} - ${status}</span><div class="mini"><button class="abrir" onclick="abrir('${id}',${idx})">Abrir</button><button class="excluir" onclick="excluir('${id}',${idx})">Excluir</button></div>`;
    div.appendChild(d);
  });
}
function abrir(id,idx){
  const lista=getSalvos(id); const it=lista[idx]; if(!it) return;
  const campos=getCampos(id);
  campos.forEach((c,i)=>c.value=it.valores[i]||'');
  document.getElementById('pesq-'+id).classList.remove('mostrar');
  window.scrollTo({top:0,behavior:'smooth'});
  toast('📂 Aberto!');
}
async function excluir(id,idx){
  const ok = await confirmar('Excluir este salvo?');
  if(!ok) return;
  const lista=getSalvos(id); const removido=lista.splice(idx,1)[0];
  localStorage.setItem(getChave(id), JSON.stringify(lista));
  let pend=getPendentes().filter(p=> !(p.id && removido.id && p.id===removido.id));
  setPendentes(pend);
  listar(id); verificarPendentes(); toast('Excluído');
}
function verificarPendentes(){
  const pend=getPendentes();
  const banner=document.getElementById('bannerSync');
  document.getElementById('statusNet').textContent = navigator.onLine ? '🟢 Online - salvando direto na Base de Dados' : '🔴 Offline - salvando só no celular';
  if(pend.length>0 && navigator.onLine){
    document.getElementById('qtdPend').textContent=pend.length;
    banner.style.display='block';
  } else {
    banner.style.display='none';
  }
}
function fecharBanner(){ document.getElementById('bannerSync').style.display='none'; }

let sincronizando = false;
async function sincronizarTudo(){
  if(sincronizando) return;
  const pend=getPendentes();
  if(!pend.length){ toast('Nada pra sincronizar'); return; }
  if(!navigator.onLine){ toast('Sem internet ainda'); return; }
  sincronizando = true;
  toast('🔄 Sincronizando '+pend.length+'...');
  let confirmados = [];
  let falhou = [];
  // Manda 1 por 1, esperando confirmar cada um
  for(const item of pend){
    const ok = await enviarUm(item);
    if(ok) confirmados.push(item.id);
    else falhou.push(item);
  }
  // Apaga do aparelho SÓ os confirmados
  if(confirmados.length > 0){
    setPendentes(getPendentes().filter(p => !confirmados.includes(p.id)));
    ['anexo1','anexo2','anexo3'].forEach(a=>{
      const salvos = getSalvos(a).filter(s => !confirmados.includes(s.id));
      localStorage.setItem(getChave(a), JSON.stringify(salvos));
    });
  }
  if(falhou.length === 0){
    document.getElementById('bannerSync').style.display='none';
    toast('✅ Sincronizado 100%! Celular limpo.');
  } else {
    toast('⚠️ '+confirmados.length+' confirmados, '+falhou.length+' ficaram no aparelho pra tentar depois');
    verificarPendentes();
  }
  sincronizando = false;
  ['anexo1','anexo2','anexo3'].forEach(a=>{ const el=document.getElementById('lista-'+a); if(el) listar(a); });
}
// ===== ENUMERAR AUTOMÁTICO NO ENTER =====
function initEnum(){
  document.querySelectorAll('textarea.enum').forEach(ta=>{
    ta.addEventListener('focus', ()=>{
      if(ta.value.trim()===''){ ta.value='1. '; }
    });
    ta.addEventListener('keydown', (e)=>{
      if(e.key==='Enter'){
        e.preventDefault();
        const pos=ta.selectionStart;
        const antes=ta.value.substring(0,pos);
        const depois=ta.value.substring(ta.selectionEnd);
        const linhas=antes.split('\n');
        const ultima=linhas[linhas.length-1];
        const m=ultima.match(/^\s*(\d+)\.\s/);
        const prox=m ? parseInt(m[1])+1 : linhas.length+1;
        ta.value=antes+'\n'+prox+'. '+depois;
        const novaPos=pos+('\n'+prox+'. ').length;
        ta.selectionStart=ta.selectionEnd=novaPos;
      }
    });
  });
}
// ===== SINCRONIZAR IDENTIFICAÇÃO ENTRE OS 3 ANEXOS =====
function initSyncIdent(){
  const campos = document.querySelectorAll('[data-sync]');
  try{
    const salvo = JSON.parse(localStorage.getItem('admip_ident')||'{}');
    campos.forEach(c=>{
      const k = c.getAttribute('data-sync');
      if(salvo[k]) c.value = salvo[k];
    });
  }catch(e){}
  campos.forEach(c=>{
    const copiar = ()=>{
      const k = c.getAttribute('data-sync');
      const v = c.value;
      campos.forEach(outro=>{
        if(outro.getAttribute('data-sync')===k) outro.value = v;
      });
      try{
        const atual = JSON.parse(localStorage.getItem('admip_ident')||'{}');
        atual[k]=v;
        localStorage.setItem('admip_ident', JSON.stringify(atual));
      }catch(e){}
    };
    c.addEventListener('input', copiar);
    c.addEventListener('change', copiar);
  });
}
// ===== BUSCAR CONGREGAÇÃO - LISTA ABRE EMBAIXO DO CAMPO =====
let LISTA_CONGREGACOES = [];
async function carregarCongregacoes(){
  try{
    const resp = await fetch(URL_IGREJAS + "?action=congregacoes");
    const dados = await resp.json();
    let lista = [];
    if(dados.data && Array.isArray(dados.data)) lista = dados.data;
    else if(Array.isArray(dados)) lista = dados;
    else if(dados.igrejas) lista = dados.igrejas;
    LISTA_CONGREGACOES = [...new Set(lista.map(v=>String(v||'').trim()).filter(v=>v!==''))].sort();
  }catch(e){ LISTA_CONGREGACOES = []; }
  document.querySelectorAll('.aviso-cong').forEach(el=>{
    el.textContent = LISTA_CONGREGACOES.length + ' congregações carregadas';
  });
  initBuscaCong();
}
function initBuscaCong(){
  const input = document.querySelector('#anexo1 .busca-cong');
  const caixa = document.getElementById('lista-congregacoes');
  if(!input || !caixa) return;
  function mostrar(filtradas){
    if(!filtradas.length){ caixa.style.display='none'; return; }
    caixa.innerHTML = '';
    filtradas.forEach(nome=>{
      const d = document.createElement('div');
      d.textContent = nome;
      d.addEventListener('click', ()=>{
        input.value = nome;
        caixa.style.display='none';
        document.querySelectorAll('[data-sync="congregacao"]').forEach(outro=>{ outro.value = nome; });
        try{
          const atual = JSON.parse(localStorage.getItem('admip_ident')||'{}');
          atual['congregacao']=nome;
          localStorage.setItem('admip_ident', JSON.stringify(atual));
        }catch(e){}
      });
      caixa.appendChild(d);
    });
    caixa.style.display='block';
  }
  input.addEventListener('input', ()=>{
    const termo = input.value.toLowerCase().trim();
    if(termo.length < 2){ caixa.style.display='none'; return; }
    const filtradas = LISTA_CONGREGACOES.filter(n=>n.toLowerCase().includes(termo)).slice(0,30);
    mostrar(filtradas);
  });
  input.addEventListener('focus', ()=>{
    if(!input.value && LISTA_CONGREGACOES.length){
      mostrar(LISTA_CONGREGACOES.slice(0,30));
    }
  });
  document.addEventListener('click', (e)=>{
    if(e.target!==input && !caixa.contains(e.target)) caixa.style.display='none';
  });
}
window.addEventListener('load', verificarPendentes);
window.addEventListener('load', initEnum);
window.addEventListener('load', initSyncIdent);
window.addEventListener('load', carregarCongregacoes);
window.addEventListener('online', verificarPendentes);
window.addEventListener('online', sincronizarTudo);
window.addEventListener('offline', verificarPendentes);