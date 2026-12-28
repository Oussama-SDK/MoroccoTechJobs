// Development environment.
// useMockApi: false = every page reads and writes through the Laravel API (via proxy.conf.json).
// true = the interface runs alone, on in-memory demo data that is lost on reload.
// demoData: shows the "Demo data" label. Turn it off once the database holds real job offers.
// authEnabled: false = single-user app, no sign-in screen. The login code is kept;
// set it to true (here and in environment.prod.ts) to bring sign-in back.
// localUser: who the app greets while sign-in is off. Put your name here if you like.
export const environment = {
  production: false,
  apiUrl: '/api/v1',
  useMockApi: false,
  demoData: true,
  authEnabled: false,
  localUser: { id: 1, name: '', email: '' },
};
