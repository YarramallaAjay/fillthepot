import * as THREE from "three";

export function createWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime:       { value: 0 },
      uWaterColor: { value: new THREE.Color(0x1e90ff) },
      uFillLevel:  { value: 0.0 },
      uOpacity:    { value: 0.72 },
    },
    vertexShader: /* glsl */`
      precision mediump float;

      uniform float uTime;
      uniform float uFillLevel;

      varying vec2  vUv;
      varying float vWave;

      void main() {
        vUv = uv;
        vec3 pos = position;

        // Ripple only when there's water
        float wave = sin(pos.x * 7.0 + uTime * 2.2) * 0.009
                   + sin(pos.z * 5.5 + uTime * 1.7) * 0.007;
        pos.y += wave * uFillLevel;
        vWave = wave;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      precision mediump float;

      uniform vec3  uWaterColor;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uFillLevel;

      varying vec2  vUv;
      varying float vWave;

      void main() {
        // Caustic shimmer from wave data
        float shimmer = 0.82 + 0.18 * (vWave * 50.0);

        // Radial gradient — darker at edges (Fresnel-like)
        float dist = length(vUv - 0.5) * 2.0;
        float edge = 1.0 - smoothstep(0.3, 1.0, dist);

        // Animated color tint
        float pulse = 0.5 + 0.5 * sin(uTime * 0.8);
        vec3 color = uWaterColor * shimmer;
        color = mix(color, color * 1.15, pulse * 0.2);

        float alpha = uOpacity * edge * (0.6 + 0.4 * uFillLevel);
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    side: THREE.FrontSide,
    depthWrite: false,
  });
}
