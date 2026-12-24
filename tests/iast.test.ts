import { describe, expect, it } from "vitest";
import { toIast } from "../src/data/iast";

describe("Devanagari to IAST", () => {
  it("transliterates common vocabulary", () => {
    expect(toIast("मेष")).toBe("meṣa");
    expect(toIast("वृषभ")).toBe("vṛṣabha");
    expect(toIast("मिथुनम्")).toBe("mithunam");
    expect(toIast("कर्कट")).toBe("karkaṭa");
    expect(toIast("सिंह")).toBe("siṃha");
    expect(toIast("देवः")).toBe("devaḥ");
    expect(toIast("गृहम्")).toBe("gṛham");
    expect(toIast("पृष्ठतः")).toBe("pṛṣṭhataḥ");
    expect(toIast("अश्वत्थः")).toBe("aśvatthaḥ");
    expect(toIast("सूर्यास्तः")).toBe("sūryāstaḥ");
  });

  it("keeps spaces in phrases", () => {
    expect(toIast("पूर्णबाहुकं युतकम्")).toBe("pūrṇabāhukaṃ yutakam");
  });

  it("handles conjuncts and mātrās", () => {
    expect(toIast("पार्ष्णी")).toBe("pārṣṇī");
    expect(toIast("द्राक्षा")).toBe("drākṣā");
    expect(toIast("कङ्कतम्")).toBe("kaṅkatam");
  });
});
