"use client";
import { createContext, useContext } from "react";

export const FormHostContext = createContext<{ close: () => void }>({ close: () => {} });
export const useFormHost = () => useContext(FormHostContext);
