"use client";

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import {
  createTransform,
  persistReducer,
  persistStore,
  type PersistConfig,
} from "redux-persist";
import { TypedUseSelectorHook, useDispatch, useSelector } from "react-redux";
import dataSlice from "@/libs/dataslice";
import storage from "redux-persist/lib/storage";

const rootReducer = combineReducers({
  dataSlice,
});

type DataState = ReturnType<typeof dataSlice>;

// A request's status and error belong to that one page visit. If they were
// saved, an old failure (e.g. "We can't reach our servers") would show up
// again on the next visit, and a page refresh mid-request could leave the
// form stuck on "submitting". They also made the server-drawn signup page
// differ from the browser's, which React reports as a hydration error.
const dropRequestState = createTransform<DataState, DataState>(
  (state) => ({ ...state, status: "idle", error: null }),
  (state) => ({ ...state, status: "idle", error: null }),
  { whitelist: ["dataSlice"] },
);

const persistConfig: PersistConfig<ReturnType<typeof rootReducer>> = {
  key: "root",
  storage,
  whitelist: ["dataSlice"], // must match the key in combineReducers exactly
  transforms: [dropRequestState],
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({ serializableCheck: false }),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
