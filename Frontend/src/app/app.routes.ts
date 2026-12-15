import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'cadastro',
    loadComponent: () => import('./pages/cadastro/cadastro.page').then((m) => m.CadastroPage),
  },
  {
    path: 'menu',
    loadComponent: () => import('./pages/menu/menu.page').then((m) => m.MenuPage),
  },
  {
    path: 'view',
    loadComponent: () => import('./pages/view/view.page').then((m) => m.ViewPage),
  },
  {
    path: 'tabs',
    loadComponent: () => import('./tabs/tabs.page').then(m => m.TabsPage),
    children: [
      {
        path: 'inicio',
        loadComponent: () => import('./tabs/inicio/inicio.page').then(m => m.InicioPage),
      },
      {
        path: 'busca',
        loadComponent: () => import('./tabs/busca/busca.page').then(m => m.BuscaPage),
      },
      {
        path: 'pedidos',
        loadComponent: () => import('./tabs/pedidos/pedidos.page').then(m => m.PedidosPage),
      },
      {
        path: 'perfil',
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./tabs/perfil/perfil.page').then(m => m.PerfilPage),
          },
          {
            path: 'dados',
            loadComponent: () =>
              import('./tabs/perfil/dados/dados.page').then(m => m.DadosPage),
          },
          {
            path: 'configuracoes',
            loadComponent: () => import('./tabs/perfil/configuracoes/configuracoes.page').then(m => m.ConfiguracoesPage)
          },
          {
            path: 'notificacoes',
            loadComponent: () => import('./tabs/perfil/notificacoes/notificacoes.page').then(m => m.NotificacoesPage)
          },
          {
            path: 'agenda',
            loadComponent: () => import('./tabs/perfil/agenda/agenda.page').then(m => m.AgendaPage)
          },
        ]
      },
      {
        path: 'update',
        loadComponent: () => import('./tabs/update/update.page').then((m) => m.UpdatePage),
      },
      {
        path: '',
        redirectTo: 'inicio',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: 'add-servico',
    loadComponent: () => import('./pages/add-servico/add-servico.page').then(m => m.AddServicoPage)
  },
  {
    path: 'add-caracteristica',
    loadComponent: () => import('./pages/add-caracteristica/add-caracteristica.page').then(m => m.AddCaracteristicaPage)
  },
  {
    path: 'avaliacoes',
    loadComponent: () => import('./pages/avaliacao/avaliacao.page').then(m => m.AvaliacaoPage)
  },
  {
    path: 'chat/:pedidoId',
    loadComponent: () => import('./pages/chat/chat.page').then(m => m.ChatPage)
  },

  {
    path: '**',
    redirectTo: 'login',
  },











];
