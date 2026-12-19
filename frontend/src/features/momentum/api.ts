import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@/lib/api/client";

export type Momentum = Schemas["MomentumOut"];
export type Pulse = Schemas["PulseOut"];

export const momentumKey = ["momentum"] as const;

export function useMomentum() {
  return useQuery({
    queryKey: momentumKey,
    queryFn: () => unwrap(api.GET("/api/v1/momentum", {})),
  });
}

export function usePulse() {
  return useQuery({
    queryKey: [...momentumKey, "pulse"],
    queryFn: () => unwrap(api.GET("/api/v1/momentum/pulse", {})),
    staleTime: 10 * 60 * 1000,
  });
}
