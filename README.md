# ChamaPro

[Documentação do projeto](https://docs.google.com/document/d/1ldlD9r50mjYXmuNqMEv97IMSc48Yor9MBQDDlyBlptM/edit?usp=sharing)

Vídeo de demonstração: [LINK_DO_VIDEO](COLOQUE_O_LINK_AQUI)

## Sobre

O ChamaPro é um aplicativo mobile para solicitação e contratação de serviços elétricos no Vale do Aço. Clientes encontram eletricistas autônomos, enviam um pedido, conversam pelo chat interno e, ao fim do serviço, os dois lados se avaliam.

## Problema que resolve

- A contratação depende de indicações e de publicações soltas em grupos de WhatsApp e redes sociais
- O cliente não tem como verificar a reputação do profissional antes de contratar
- O profissional não tem um lugar organizado para apresentar seus serviços e controlar a demanda

## Funcionalidades

- **Busca de profissionais** por nome ou serviço, com ordenação por distância ou avaliação
- **Pedidos** com data, horário, endereço, preço, descrição e urgência
- **Agenda** do profissional, sem conflito de horários
- **Chat** em tempo real entre cliente e profissional
- **Avaliações** mútuas após o serviço, com média no perfil
- **Notificações** de pedidos e mensagens
- **Acessibilidade**: filtro por profissionais que atendem pessoas com dificuldade para escutar (Libras) ou baixa visibilidade
- **Perfil** com foto, edição de dados e exclusão de conta

## Tecnologias

### Frontend

| Tecnologia | Descrição |
|---|---|
| [Angular](https://angular.dev/) | Framework principal (versão 20) |
| [Ionic Framework](https://ionicframework.com/) | Componentes de interface (versão 8) |
| [Capacitor](https://capacitorjs.com/) | App Android, geolocalização e notificações locais (versão 8) |
| TypeScript | Linguagem |
| STOMP / SockJS | Chat em tempo real |

### Backend

| Tecnologia | Descrição |
|---|---|
| [Java](https://www.oracle.com/java/) | Linguagem (versão 21) |
| [Spring Boot](https://spring.io/projects/spring-boot) | API REST e WebSocket (versão 3.5) |
| Spring Security + JWT | Autenticação e perfis CLIENTE e PROFISSIONAL |
| Spring Data JPA | Persistência |
| [PostgreSQL (Neon)](https://neon.com/) | Banco de dados |
| Swagger (springdoc) | Documentação da API |
| Docker | Contêiner da API |

### APIs externas

- [ViaCEP](https://viacep.com.br/): converte o CEP em rua e cidade
- [Nominatim (OpenStreetMap)](https://nominatim.org/): converte o endereço em coordenadas
- [Cloudinary](https://cloudinary.com/): armazena as fotos de perfil

## Arquitetura

```
ChamaPro
├── Backend                 # API Spring Boot
│   ├── src/main/java/com/cefet/chamapro
│   │   ├── config
│   │   ├── controller
│   │   ├── dto
│   │   ├── entity
│   │   ├── exception
│   │   ├── repository
│   │   ├── security
│   │   └── service
│   ├── src/main/resources  # application.properties e data.sql
│   └── Dockerfile
├── Frontend                # App Ionic/Angular
│   ├── android
│   └── src/app
│       ├── components
│       ├── model
│       ├── pages
│       ├── services
│       ├── tabs
│       └── utils
├── LICENSE
└── README.md
```

## Rodando o back-end

Pré-requisitos: Java 21 e um banco PostgreSQL.

Defina as variáveis de ambiente `DATABASE_URL` (formato `jdbc:postgresql://...`), `DATABASE_USERNAME` e `DATABASE_PASSWORD`. Depois:

```bash
cd Backend
chmod +x mvnw
./mvnw spring-boot:run
```

A documentação da API fica em http://localhost:8080/swagger-ui/index.html.

## Rodando o front-end

```bash
cd Frontend
npm install
npm start
```

O app abre em http://localhost:4200. A URL da API fica em `src/environments/environment.ts` e `environment.prod.ts`. Ajuste para o endereço do seu back-end.

Para gerar o app Android:

```bash
npm run build && npx cap sync android
```

Depois, abra a pasta `Frontend/android` no Android Studio.

## Dados de teste

O arquivo `data.sql` cria o catálogo de serviços, as características e usuários de teste (senha `123456`):

- **Clientes:** marcia@email.com, maurilio@email.com, marcelo@email.com
- **Profissionais:** carlos@email.com, kayo@email.com, rafael.oliveira@email.com

## Autores

- Gabriel Miranda Nascimento - [@GabrielMiranda8](https://github.com/GabrielMiranda8)
- Henrique Lelis Costa - [SEU_USUARIO](https://github.com/SEU_USUARIO)

**Orientador:** Dr. Maurílio Alves Martins da Costa
CEFET-MG, Campus Timóteo

## Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).
