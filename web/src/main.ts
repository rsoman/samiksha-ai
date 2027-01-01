import { createApp } from "vue";
import { createWebHistory } from "vue-router";
import App from "./App.vue";
import { createAppRouter } from "./router";

// This file starts the app, so it is the one place allowed to do work when it loads.
createApp(App).use(createAppRouter(createWebHistory())).mount("#app");
