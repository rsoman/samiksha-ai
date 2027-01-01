import { createRouter, type Router, type RouterHistory } from "vue-router";

/** Builds the app's router on the given browser history, loading each page only when it is opened. */
export function createAppRouter(history: RouterHistory): Router {
  return createRouter({
    history,
    routes: [
      {
        path: "/",
        name: "home",
        component: () => import("./features/home/views/HomeView.vue"),
      },
    ],
  });
}
