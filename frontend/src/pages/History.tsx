import { useLoaderData } from "react-router-dom";
import type { Measurement } from "../measurements/api";
import { Records } from "../shared/Records";

export function History() {
  const entries = useLoaderData<Measurement[]>();
  return <><h1>История измерений</h1><Records entries={entries}/></>;
}
