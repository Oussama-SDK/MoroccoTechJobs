// Development environment.
// useMockApi: answers /api/v1/* with in-memory demo data until the Laravel endpoints exist.
// Set it to false to talk to the real backend through proxy.conf.json.
// authEnabled: false = single-user app, no sign-in screen. The login code is kept;
// set it to true (here and in environment.prod.ts) to bring sign-in back.
// localUser: who the app greets while sign-in is off. Put your name here if you like.
export const environment = {
  production: false,
  apiUrl: '/api/v1',
  useMockApi: true,
  authEnabled: false,
  localUser: { id: 1, name: '', email: '' },
};
