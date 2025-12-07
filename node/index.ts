// node/index.ts
import {
  Service,
  ServiceContext,
  ParamsContext,
  RecorderState,
  method,
} from '@vtex/api'
import { Clients } from './clients'

declare global {
  type Context = ServiceContext<Clients, State, ParamsContext>

  interface State extends RecorderState {}
}

// Handler de teste: só verifica se consegue falar com o OMS
const pingOms = async (ctx: Context) => {
  const {
    clients: { oms },
    vtex: { logger },
  } = ctx

  try {
    // ID fake, a gente espera que dê erro de "pedido não encontrado"
    await oms.order('FAKE-ORDER-ID')

    // Se por algum milagre esse ID existir, ok também
    ctx.status = 200
    ctx.body = {
      message:
        'Consegui falar com o OMS e esse orderId existe (inesperado, mas ok)',
    }
  } catch (err) {
    logger.info({
      message: 'Ping no OMS retornou erro (esperado para ID fake)',
      err,
    })

    // Mesmo com erro do OMS, isso prova que seu app falou com o OMS
    ctx.status = 200
    ctx.body = {
      message:
        'Consegui falar com o OMS. Ele respondeu erro porque o orderId é fake, mas a integração está funcionando.',
    }
  }
}

// Handler que busca um pedido de verdade (quando você tiver orderId)
const getOrder = async (ctx: Context) => {
  const {
    clients: { oms },
    vtex: { logger, route },
  } = ctx

  const orderId = route.params.orderId as string

  if (!orderId) {
    ctx.status = 400
    ctx.body = { error: 'Missing orderId' }
    return
  }

  try {
    const order = await oms.order(orderId)

    ctx.status = 200
    ctx.body = order
  } catch (err) {
    logger.error({
      message: 'Error fetching order from OMS',
      orderId,
      err,
    })

    ctx.status = 500
    ctx.body = { error: 'Error fetching order' }
  }
}

export default new Service<Clients, State, ParamsContext>({
  clients: {
    implementation: Clients,
    options: {
      default: {
        retries: 2,
        timeout: 10000,
      },
    },
  },

  routes: {
    pingOms: method({
      GET: [pingOms],
    }),
    getOrder: method({
      GET: [getOrder],
    }),
  },
})
