export declare const CORE_URL: string;
export declare const SAMPLES: { repo: string; ref: string; dir: string };
/** Where Live2D's terms are, for asking before fetching. */
export declare const TERMS: { core: string; model: string };
/** Core as <dir>/live2dcubismcore.min.js and the model in <dir>/model/ (each only when missing). */
export declare function fetchLive2d(dir: string, onStep?: (what: string) => void): Promise<void>;
/** Whether Core and the model are there. */
export declare function hasLive2d(dir: string): boolean;
