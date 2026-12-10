import type { Horloge } from "@avant-premiere/core";

export class HorlogeSysteme implements Horloge {
  maintenant(): Date {
    return new Date();
  }
}
