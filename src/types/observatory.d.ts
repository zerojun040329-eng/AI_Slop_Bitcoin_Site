declare module 'world-atlas/*.json' {
  const topology: {
    type: 'Topology';
    objects: Record<string, unknown>;
    arcs: number[][][];
    transform?: {
      scale: [number, number];
      translate: [number, number];
    };
  };
  export default topology;
}
