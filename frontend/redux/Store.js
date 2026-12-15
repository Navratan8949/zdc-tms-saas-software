import { configureStore } from "@reduxjs/toolkit";
import userReducer from "./features/userSlice";
import branchReducer from "./features/branchSlice";

const store = configureStore({
  reducer: {
    user: userReducer,
    branch: branchReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
      immutableCheck: false,
    }),
});

export default store;
