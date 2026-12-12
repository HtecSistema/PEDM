// ===== nao faça nada por conta proria =====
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
function getCampos(id){ return Array.from(document.querySelectorAll('#'+id+' input:not([id^="busca"]):not(#zap-dirigente-projeto):not(#check-dirigente), #'+id+' textarea, #'+id+' select')); }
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

// ===== RASCUNHO AUTOMATICO - DIGITOU JA GUARDA, FECHOU VOLTA TUDO =====
function chaveRascunhoAuto(id){ return 'admip_rascunho_auto_'+id; }
function initRascunhoAuto(){
  ['anexo1','anexo2','anexo3'].forEach(function(id){
    var campos = getCampos(id);
    // Restaura o que ficou digitado sem salvar
    try{
      var salvo = JSON.parse(localStorage.getItem(chaveRascunhoAuto(id))||'null');
      if(salvo && salvo.length){
        var todosVazios = campos.every(function(c){ return (c.value||'').trim()===''; });
        if(todosVazios){
          campos.forEach(function(c,i){ if(salvo[i]!==undefined) c.value = salvo[i]; });
        }
      }
    }catch(e){}
    // Salva a cada letra
    campos.forEach(function(c){
      c.addEventListener('input', function(){
        try{ localStorage.setItem(chaveRascunhoAuto(id), JSON.stringify(campos.map(function(x){ return x.value||''; }))); }catch(e){}
      });
      c.addEventListener('change', function(){
        try{ localStorage.setItem(chaveRascunhoAuto(id), JSON.stringify(campos.map(function(x){ return x.value||''; }))); }catch(e){}
      });
    });
  });
}
function limparRascunhoAuto(id){
  try{ localStorage.removeItem(chaveRascunhoAuto(id)); }catch(e){}
}

// ===== ENVIA 1 E ESPERA A PLANILHA CONFIRMAR =====
async function enviarUm(item){
  for(let tentativa=1; tentativa<=3; tentativa++){
    try{
      const resp = await fetch(URL_SHEETS, {
        method:'POST',
        headers:{'Content-Type':'text/plain;charset=utf-8'},
        body: JSON.stringify({aba:item.aba, valores:item.valores, id:item.id, acao:item.acao||'salvar', linha:item.linha, foneDirigente:item.foneDirigente||'', codigoAutenticacao:item.codigoAutenticacao||'', codigoAlteracao:item.codigoAlteracao||'', idsRascunhos:item.idsRascunhos||[]})
      });
      const texto = await resp.text();
      let dados = {};
      try{ dados = JSON.parse(texto); }catch(e){}
      if(dados.result === 'ok' || dados.result === 'ja_salvo'){
        return true;
      }
    }catch(e){}
    if(tentativa<3) await new Promise(r=>setTimeout(r, 2000*tentativa));
  }
  return false;
}

function montarValores(id){
  const campos = getCampos(id);
  const valores = campos.map(c=>c.value||'');
  // Ultimo valor = quem preencheu, pro script nao comer a Observacao
  const dirigente = (document.querySelector('#'+id+' [data-sync="dirigente"]')?.value || document.getElementById('input-dirigente')?.value || '').trim();
  valores.push(dirigente);
  return {campos: campos, valores: valores};
}

function validarCongregacao(){
  const congInput = document.querySelector('#anexo1 .busca-cong');
  if(congInput && congInput.value.trim() !== ''){
    if(!LISTA_CONGREGACOES.includes(congInput.value.trim())){
      toast('⚠️ Escolha uma congregação da lista!');
      congInput.value = '';
      congInput.focus();
      return false;
    }
  }
  if(congInput && congInput.value.trim() === ''){
    toast('⚠️ Escolha uma congregação da lista!');
    congInput.focus();
    return false;
  }
  return true;
}

async function salvarRascunho(id){
  if(!validarCongregacao()) return;
  const montado = montarValores(id);
  const campos = montado.campos;
  const valores = montado.valores;
  if(valores.join('').trim()===''){ toast('Preencha algo antes de salvar'); return; }
  const titulo = valores.find(v=>v.trim()!=='')||'Sem título';
  const item = {aba:nomeAba(id), anexo:id, titulo:titulo, data:new Date().toLocaleString('pt-BR'), valores:valores, id:gerarId(), acao:'salvar_rascunho', foneDirigente:(document.getElementById('zap-dirigente-projeto')?.value||''), codigoAutenticacao:'', codigoAlteracao:''};
  if(navigator.onLine){
    toast('⏳ Salvando rascunho...');
    const ok = await enviarUm(item);
    if(ok){
      toast('📝 Rascunho salvo na guia Rascunhos!');
      travarIdent();
      return;
    }
    toast('⚠️ Não confirmou, ficou salvo no aparelho');
  }
  const lista=getSalvos(id);
  lista.unshift(item);
  localStorage.setItem(getChave(id), JSON.stringify(lista));
  const pend=getPendentes();
  pend.push(item);
  setPendentes(pend);
  toast('📱 Sem internet - Rascunho só no celular, vai sincronizar depois');
  listar(id);
  verificarPendentes();
  travarIdent();
}

// Mantido pra nao quebrar nada que ainda chame salvar()
async function salvar(id){ return salvarRascunho(id); }

// ===== JUNTAR RASCUNHOS DO MESMO DEPARTAMENTO / CONGREGACAO =====
let idsJuntarSelecionados = [];
let rascunhosJuntar = [];
async function abrirJuntar(id){
  const box = document.getElementById('juntar-'+id);
  if(!box) return;
  const estaAberto = box.style.display !== 'none';
  if(estaAberto){ box.style.display = 'none'; return; }
  box.style.display = 'block';
  const div = document.getElementById('lista-juntar-'+id);
  div.innerHTML = '⏳ Buscando rascunhos...';
  idsJuntarSelecionados = [];
  rascunhosJuntar = [];
  try{
    const resp = await fetch(URL_SHEETS + '?action=listar&aba=Rascunhos&t=' + Date.now());
    const dados = await resp.json();
    const todos = dados.data || [];
    const abaNome = nomeAba(id);
    // So do mesmo anexo, mesma congregacao e mesmo departamento do que esta na tela
    const campos = getCampos(id);
    const congAtual = (campos[0]?.value||'').trim();
    const deptAtual = (campos[2]?.value||'').trim();
    const filtrados = todos.filter(function(r){
      if(r.anexo !== abaNome) return false;
      var v = r.valores || [];
      var cong = (v[0]||'').trim();
      var dept = (v[2]||'').trim();
      if(congAtual && cong !== congAtual) return false;
      if(deptAtual && dept !== deptAtual) return false;
      return true;
    });
    if(!filtrados.length){ div.innerHTML = '<div class="vazio">Nenhum rascunho desse departamento / congregação.</div>'; return; }
    rascunhosJuntar = filtrados;
    div.innerHTML = '';
    filtrados.forEach(function(r, idx){
      var v = r.valores || [];
      var titulo = v.find(function(x){ return (x||'').trim()!==''; }) || 'Sem título';
      var label = document.createElement('label');
      label.style.display = 'block';
      label.style.margin = '6px 0';
      label.innerHTML = '<input type="checkbox" data-juntar-idx="'+idx+'"> <b>'+titulo+'</b> <span style="opacity:.6;font-size:12px">- '+(v[0]||'')+' / '+(v[2]||'')+'</span>';
      div.appendChild(label);
    });
  }catch(e){
    div.innerHTML = '<div class="vazio">Sem internet pra buscar rascunhos. Tenta de novo com internet.</div>';
  }
}
async function confirmarJuntar(id){
  const checks = document.querySelectorAll('#juntar-'+id+' input[type="checkbox"]:checked');
  if(!checks.length){ toast('Marca pelo menos 1 rascunho pra juntar'); return; }
  const ok = await confirmar('Juntar os rascunhos selecionados neste formulário?');
  if(!ok) return;
  const campos = getCampos(id);
  idsJuntarSelecionados = [];
  checks.forEach(function(ch){
    const idx = Number(ch.getAttribute('data-juntar-idx'));
    const r = rascunhosJuntar[idx];
    if(!r) return;
    idsJuntarSelecionados.push(r.id);
    const vals = r.valores || [];
    // Junta campo por campo: se esta vazio, pega do rascunho. Se os dois tem e sao diferentes, concatena.
    campos.forEach(function(c, i){
      const novo = (vals[i]||'').trim();
      if(!novo) return;
      const atual = (c.value||'').trim();
      if(!atual) c.value = novo;
      else if(atual !== novo && !atual.includes(novo)) c.value = atual + '\n---\n' + novo;
    });
  });
  // Salva o rascunho automatico com o que juntou
  try{ localStorage.setItem(chaveRascunhoAuto(id), JSON.stringify(campos.map(function(x){ return x.value||''; }))); }catch(e){}
  document.getElementById('juntar-'+id).style.display = 'none';
  toast('🔗 Juntado! Confere e aperta Concluir e Autenticar.');
}

// ===== CONCLUIR E AUTENTICAR - SO FINAL VAI PRO ANEXO OFICIAL =====
async function concluirAutenticar(id){
  if(!validarCongregacao()) return;
  const montado = montarValores(id);
  const campos = montado.campos;
  const valores = montado.valores;
  if(valores.join('').trim()===''){ toast('Preencha algo antes de concluir'); return; }
  // Se ainda tem campo vazio, pergunta se quer concluir mesmo
  const vazios = campos.filter(function(c){ return (c.value||'').trim()===''; }).length;
  if(vazios > 0){
    const ok = await confirmar('Ainda tem '+vazios+' campo(s) vazio(s). Quer concluir mesmo assim?');
    if(!ok) return;
  }
  // AnexoI so conclui autenticado
  if(id === 'anexo1'){
    const check = document.getElementById('check-dirigente');
    if(!check || !check.checked){
      toast('⚠️ Precisa autenticar o dirigente no Zap antes de concluir!');
      abrirModalZap();
      return;
    }
    if(!codigoAtual){
      toast('⚠️ Precisa autenticar o dirigente no Zap antes de concluir!');
      abrirModalZap();
      return;
    }
  }
  const ok2 = await confirmar('Já concluiu de verdade? Depois de autenticar vai ficar só 1 oficial e os rascunhos vão ser apagados.');
  if(!ok2) return;
  const titulo = valores.find(v=>v.trim()!=='')||'Sem título';
  const item = {aba:nomeAba(id), anexo:id, titulo:titulo, data:new Date().toLocaleString('pt-BR'), valores:valores, id:gerarId(), acao:'concluir', foneDirigente:(document.getElementById('zap-dirigente-projeto')?.value||''), codigoAutenticacao:codigoAtual||'', codigoAlteracao:codigoAlteracao||'', idsRascunhos:idsJuntarSelecionados.slice()};
  if(!navigator.onLine){ toast('⚠️ Precisa de internet pra concluir e autenticar!'); return; }
  toast('⏳ Concluindo e autenticando...');
  const ok = await enviarUm(item);
  if(ok){
    toast('✅ Concluído e autenticado! Ficou só 1 oficial.');
    travarIdent();
    idsJuntarSelecionados = [];
    limparRascunhoAuto(id);
    campos.forEach(c=>{ if(!c.hasAttribute('data-sync')) c.value=''; });
    const check2 = document.getElementById('check-dirigente');
    if(check2) check2.checked = false;
    const badge = document.getElementById('badge-dirigente');
    if(badge) badge.textContent = '⏳ Pendente';
    const authBox = document.getElementById('auth-dirigente');
    if(authBox) authBox.classList.remove('verificado');
    codigoAtual = '';
    return;
  }
  toast('⚠️ Não confirmou. Tenta de novo.');
}


async function limparAnexo(id){
  if(estaTravado()){
    toast('⚠️ Identificação travada. Pra trocar, usa o botão Trocar de igreja.');
    // Limpa só os campos do anexo, NÃO apaga congregação / departamento
    getCampos(id).forEach(c=>{ if(!c.hasAttribute('data-sync')) c.value=''; });
    limparRascunhoAuto(id);
    return;
  }
  const ok = await confirmar('Limpar só este anexo?');
  if(!ok) return;
  getCampos(id).forEach(c=>{ c.value=''; });
  document.querySelectorAll('[data-sync]').forEach(c=>{ c.value=''; });
  try{ localStorage.removeItem('admip_ident'); }catch(e){}
  limparRascunhoAuto(id);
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
    el.textContent = LISTA_CONGREGACOES.length + '';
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
  input.addEventListener('blur', ()=>{
    setTimeout(()=>{
      const v = input.value.trim();
      if(v !== '' && !LISTA_CONGREGACOES.includes(v)){
        input.value = '';
        document.querySelectorAll('[data-sync="congregacao"]').forEach(outro=>{ outro.value = ''; });
        toast('⚠️ Essa congregação não está na lista!');
      }
    }, 200);
  });
  document.addEventListener('click', (e)=>{
    if(e.target!==input && !caixa.contains(e.target)) caixa.style.display='none';
  });
}

window.addEventListener('load', verificarPendentes);
window.addEventListener('load', initEnum);
window.addEventListener('load', initSyncIdent);
window.addEventListener('load', travarIdent);
window.addEventListener('load', initRascunhoAuto);
window.addEventListener('load', carregarCongregacoes);
window.addEventListener('online', verificarPendentes);
window.addEventListener('online', sincronizarTudo);
window.addEventListener('offline', verificarPendentes);

let codigoAtual = '';
let codigoAlteracao = '';
function abrirModalZap(){
  const foneCampo = document.getElementById('zap-dirigente-projeto');
  if(foneCampo && foneCampo.value) document.getElementById('zap-modal').value = foneCampo.value;
  document.getElementById('modalZap').style.display='flex';
  document.getElementById('zap-modal').focus();
}
function fecharModalZap(){
  document.getElementById('modalZap').style.display='none';
}
function enviarCodigoModal(){
  let zap = (document.getElementById('zap-dirigente-projeto')?.value || document.getElementById('zap-modal').value || '').replace(/\D/g,'');
  if(zap.length < 10){ toast('⚠️ Digite o Zap com DDD!'); return; }
  if(zap.length === 10 || zap.length === 11) zap = '55' + zap;
  codigoAtual = String(Math.floor(100000 + Math.random()*900000));
  const msg = `Ola! Codigo ADMIP 360 - Dirigente:\n\nCodigo: ${codigoAtual}\n\nDigite esse codigo no formulario para confirmar que voce esta ciente e de acordo.`;
  window.open('https://wa.me/'+zap+'?text='+encodeURIComponent(msg),'_blank');
  toast('📲 Código gerado! Aperta ENVIAR no Zap');
  document.getElementById('codigo-modal').focus();
}

function confirmarCodigoModal(){
  const dig = (document.getElementById('codigo-modal').value||'').trim();
  if(dig !== '' && dig === codigoAtual){
    document.getElementById('erro-codigo').style.display='none';
    document.getElementById('check-dirigente').checked = true;
    document.getElementById('badge-dirigente').textContent = '✅ Autenticado';
    document.getElementById('auth-dirigente').classList.add('verificado');
    fecharModalZap();
    toast('✅ Dirigente autenticado!');
  } else {
    document.getElementById('erro-codigo').style.display='block';
    document.getElementById('codigo-modal').value='';
    document.getElementById('codigo-modal').focus();
  }
}

function formatarZap(el){
  let v = el.value.replace(/\D/g,'').slice(0,11);
  if(v.length > 10){
    v = '(' + v.slice(0,2) + ') ' + v.slice(2,7) + '-' + v.slice(7,11);
  } else if(v.length > 6){
    v = '(' + v.slice(0,2) + ') ' + v.slice(2,6) + '-' + v.slice(6);
  } else if(v.length > 2){
    v = '(' + v.slice(0,2) + ') ' + v.slice(2);
  } else if(v.length > 0){
    v = '(' + v;
  }
  el.value = v;
}


// ===== TRAVA IGREJA / CONGREGACAO / DEPARTAMENTO POR CELULAR =====
let codigoTroca = '';

function estaTravado(){
  try{
    var ident = JSON.parse(localStorage.getItem('admip_ident')||'{}');
    return !!(ident.congregacao && ident.departamento);
  }catch(e){ return false; }
}

function travarIdent(){
  if(!estaTravado()) return;
  var ident = JSON.parse(localStorage.getItem('admip_ident')||'{}');
  // Trava SÓ congregação + departamento no Anexo I
  document.querySelectorAll('#anexo1 [data-sync="congregacao"], #anexo1 [data-sync="departamento"]').forEach(function(c){
    c.readOnly = true;
    if(c.tagName === 'SELECT') c.disabled = true;
    c.style.background = '#f1f5f9';
    c.style.opacity = '0.8';
  });
  var topo = document.querySelector('.top .subtitulo');
  if(topo) topo.textContent = 'Você está em: ' + ident.congregacao + ' / ' + ident.departamento;
  var btn = document.getElementById('btn-trocar-igreja');
  if(btn) btn.style.display = 'block';
}

function destravarIdent(){
  // 1 - gera código e manda no Zap do dirigente
  var zap = (document.getElementById('zap-dirigente-projeto')?.value || '').replace(/\D/g,'');
  if(zap.length < 10){ toast('⚠️ Primeiro preencha o Zap do dirigente!'); return; }
  if(zap.length === 10 || zap.length === 11) zap = '55' + zap;
  codigoTroca = String(Math.floor(100000 + Math.random()*900000));
  var msg = 'Ola! Codigo ADMIP 360 - Trocar igreja:\n\nCodigo: ' + codigoTroca + '\n\nDigite esse codigo no formulario para liberar a troca de igreja / departamento.';
  window.open('https://wa.me/'+zap+'?text='+encodeURIComponent(msg),'_blank');
  toast('📲 Código enviado no Zap do dirigente!');
  // 2 - pede o código que chegou
  setTimeout(function(){
    var codigo = prompt('Digite o código que chegou no Zap do dirigente:');
    if(codigo && codigo.trim() === codigoTroca){
      localStorage.removeItem('admip_ident');
      document.querySelectorAll('#anexo1 [data-sync="congregacao"], #anexo1 [data-sync="departamento"]').forEach(function(c){
        c.readOnly = false;
        c.disabled = false;
        c.value = '';
        c.style.background = '';
        c.style.opacity = '1';
      });
      // Volta o titulo normal
      var topo = document.querySelector('.top .subtitulo');
      if(topo) topo.textContent = 'PEDM - Planejamento Estratégico e Diagnóstico do Ministério';
      toast('Pode trocar agora. Depois que salvar, vai travar de novo.');
    } else {
      toast('⚠️ Código errado. Não pode trocar.');
    }
  }, 500);
}
