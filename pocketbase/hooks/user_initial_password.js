/**
 * user_initial_password.js — senha inicial FIXA em todo acesso gerado (v0.0.179).
 *
 * Decisão do dono (Judô Tatsu): todo acesso gerado pelo painel nasce com a
 * senha inicial 'judotatsu' (DEFAULT_INITIAL_PASSWORD em src/services/
 * students.ts — manter as duas em sincronia).
 *
 * Por quê server-side: o front novo já envia 'judotatsu' em createAccess e
 * createGuardianAccess, MAS o dono testou num aparelho com bundle antigo em
 * cache (mesma causa já resolvida em students_sanitize.js) — o bundle antigo
 * gerava senha ALEATÓRIA e o servidor gravava o que viesse. O diálogo mostrava
 * 'judotatsu' e a senha real era outra: login falhava (logs 2026-12-01 01:51,
 * dois 400 em auth-with-password logo após o create).
 *
 * POR QUE onRecordCreateExecute (e não onRecordCreateRequest): no fluxo de
 * requisição do PocketBase, os valores do formulário (password/passwordConfirm
 * enviados pelo cliente) são aplicados ao registro DEPOIS do
 * onRecordCreateRequest — qualquer senha fixada lá é sobrescrita pelo payload
 * (mantenedor confirma: discussions/6607). O onRecordCreateExecute roda dentro
 * do save, depois do form load, imediatamente antes do INSERT: é o último
 * ponto onde a senha pode ser trocada com garantia.
 *
 * O que faz:
 *   • Quando quem cria é ADMIN do painel (e.auth com role 'admin' ou
 *     is_owner), força a senha do novo usuário para 'judotatsu', venha o
 *     payload de qualquer versão do front.
 *   • Signup público (/registrar, e.auth vazio) NÃO é tocado: a senha
 *     escolhida pelo usuário é preservada.
 *   • Contas EXISTENTES nunca são alteradas: o hook roda só no CREATE.
 *   • "Vincular à conta existente do responsável" não cria usuário — não passa
 *     por aqui.
 *
 * RESTRIÇÃO DA JSVM: callbacks não enxergam declarações de nível superior —
 * tudo inline, sem constantes do módulo.
 */

onRecordCreateExecute((e) => {
  var auth = e.auth
  var isAdmin = !!(
    auth &&
    auth.id !== '' &&
    (auth.getString('role') === 'admin' || auth.getBool('is_owner'))
  )
  if (!isAdmin) {
    return e.next()
  }

  try {
    var rec = e.record
    // setPassword gera o hash e é o caminho oficial (JSVM docs); o set direto
    // em 'password' passa pelo mesmo FindSetter — um cobre o outro.
    var ok = false
    try {
      rec.setPassword('judotatsu')
      ok = true
    } catch (_) {
      try {
        rec.set('password', 'judotatsu')
        ok = true
      } catch (err2) {
        console.log('[user_initial_password] setPassword falhou: ' + String(err2))
      }
    }
    if (ok) {
      console.log(
        '[user_initial_password] senha inicial fixa aplicada em conta criada pelo painel (user ' +
          rec.id +
          ')',
      )
    }
  } catch (err) {
    // Segurança de falha: nunca bloquear uma criação que hoje passaria.
    console.log('[user_initial_password] falha ao aplicar senha inicial: ' + String(err))
  }

  return e.next()
}, 'users')
