// Offline station light transport. Reads triangles and lightmap charts from
// export.py, writes a square-root encoded linear RGB multiplier, RGB8.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <embree4/rtcore.h>
#include <vector>
using namespace std;
struct V {
  float x, y, z;
  V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
  V operator-(V b) const { return {x - b.x, y - b.y, z - b.z}; }
  V operator*(float s) const { return {x * s, y * s, z * s}; }
  V cross(V b) const {
    return {y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x};
  }
  float dot(V b) const { return x * b.x + y * b.y + z * b.z; }
  V unit() const { return *this * (1.f / sqrtf(dot(*this))); }
  void read() {
    if (scanf("%f%f%f", &x, &y, &z) != 3)
      abort();
  }
};
struct Chart {
  int x, y, w, h;
  V o, u, v;
};
RTCScene scene;
float visibility(V p, V d, float dist) {
  RTCRay ray = {p.x, p.y, p.z, .002f, d.x, d.y, d.z, 0, dist, ~0u, 0, 0};
  rtcOccluded1(scene, &ray);
  return ray.tfar > 0;
}
float square(float x) { return x * x; }
V light(V p, V n, V t, V b, int samples) {
  // Cosine-weighted occlusion, stratified over near and far distances.
  float oc = 0;
  unsigned int seed = abs(int(15213 * p.x + 70789 * p.y + 432591 * p.z));
  auto random = [&]() {
    seed = seed * 1664525u + 1013904223u;
    return (seed >> 8) / 16777216.f;
  };
  float angle = random() * 6.283f;
  for (int i = 0; i < samples; i++) {
    float k = (i + .5f) / samples, a = angle + i * 2.39996f;
    V d = (t * cosf(a) + b * sinf(a)) * sqrtf(k) + n * sqrtf(1 - k);
    oc += visibility(p, d, .085f + square(random()) * 2.25f);
  }
  oc /= samples;
  auto area = [&](V c, V u, V v, float scale) {
    float total = 0;
    int rays = max(3, samples / 3);
    for (int j = 0; j < rays; j++) {
      V d = c + u * ((j + random()) / rays - .5f) + v * (random() - .5f) - p;
      float l = sqrtf(d.dot(d));
      float cosine = n.dot(d) / l;
      if (cosine > 0)
        total += visibility(p, d * (1 / l), l - .025f) * cosine * scale /
                 (scale + l * l);
    }
    return total / rays;
  };
  bool upper = p.z > 0;
  float ax = abs(p.x), side = p.x < 0 ? -1.f : 1.f;
  V ambient = {.284, .34, .428};
  V incident = {};
  if (p.z < -27.5f) {
    float tube = expf(-square((ax - 1.9f) / 1.9f));
    incident = V{.52, .67, .88} * (.27f + tube);
    ambient = ambient * .54f;
  } else {
    float ceiling = upper ? 7.02f : 5.57f;
    float band = upper && p.z > 7 ? 9.f : 4.05f;
    float a = area({0, ceiling, clamp(p.z, -24.f, 18.f)}, {band, 0, 0},
                   {0, 0, 6}, 33);
    // Cool fluorescent bounce at the centre, distinct warm pools at the sconces.
    float aperture = .89f + .11f * cosf((p.z + 1.7f) * .924f);
    incident = V{1.014, 1.075, 1.128} * (a * 2.51f * aperture);
    float spill = expf(-square((p.z + 1.8f) / 4.33f) -
                        square((p.y - 4.72f) / 2.95f) - square(ax / 3.6f));
    ambient = ambient + V{.61, .74, .87} * spill;
    if (p.z < 1) {
      float bay = -3.4f - 6.8f * floorf(-p.z / 6.8f);
      float l =
          area({side * 5.99f, 2.87f, bay}, {0, 0, 1.82}, {0, .14, 0}, 2.4f);
      incident = incident + V{2.47, 1.76, 1.09} * (l * 1.47f);
      float pool =
          expf(-square((p.z - bay) / 2.42f) - square((ax - 6.5) / 1.2f) -
               square((p.y - 2.9) / 1.82f));
      ambient = ambient + V{1.08, .772, .453} * pool;
      float fixture = -7.45f - 9.03f * roundf((-p.z - 7.45f) / 9.03f);
      float accent =
          expf(-square((p.z - fixture) / 1.15f) - square((ax - 4.36f) / 2.3f) -
               square((p.y - 5.9f) / 1.84f));
      ambient = ambient + V{.41, .34, .26} * accent;
      ambient =
          ambient + V{.24, .22, .18} * expf(-square((ax - 2.2f) / 1.8f) -
                                            square((p.y - 5.82f) / 1.32f));
      if (p.y < .15f && ax > 3.4f)
        ambient = ambient * .42f;
    } else if (p.z > 10) {
      float sky =
          area({side * 4.2f, 5.93f, 20.6f}, {2.2, 0, 0}, {0, 1.82, 0}, 8);
      incident = incident + V{2.47, 2.3, 1.94} * (sky * 2);
    }
  }
  // Pale bounce off terrazzo and saturation near the blue tactile strips.
  float bounce = clamp(-n.y + .21f, 0.f, 1.f);
  ambient = ambient + V{.435, .373, .306} * bounce;
  if (!upper)
    ambient = ambient + V{.01, .26, .61} * expf(-square((ax - 3.14) / .42) -
                                                square(p.y / .52));
  return ambient * (.045f + .955f * powf(oc, 1.6f)) +
         incident * (.34f + .66f * oc);
}
const int atlasSize = 2048;
unsigned char rgb[atlasSize * atlasSize * 3];
int main(int argc, char **argv) {
  int count;
  if (scanf("%d", &count) != 1)
    return 1;
  auto device = rtcNewDevice(nullptr);
  scene = rtcNewScene(device);
  auto geo = rtcNewGeometry(device, RTC_GEOMETRY_TYPE_TRIANGLE);
  auto vertices = (V *)rtcSetNewGeometryBuffer(
      geo, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, sizeof(V), 3 * count);
  auto index = (unsigned *)rtcSetNewGeometryBuffer(
      geo, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, 12, count);
  for (int i = 0; i < 3 * count; i++) {
    vertices[i].read();
    index[i] = i;
  }
  rtcCommitGeometry(geo);
  rtcAttachGeometry(scene, geo);
  rtcReleaseGeometry(geo);
  rtcCommitScene(scene);
  Chart q;
  vector<Chart> charts;
  while (scanf("%d%d%d%d", &q.x, &q.y, &q.w, &q.h) == 4) {
    q.o.read();
    q.u.read();
    q.v.read();
    charts.push_back(q);
  }
  int samples = argc == 2 ? max(4, atoi(argv[1])) : 48;
#pragma omp parallel for schedule(dynamic, 1)
  for (auto chart : charts) {
    auto [x, y, w, h, o, u, v] = chart;
    V t = u.unit(), b = v.unit(), n = b.cross(t).unit();
    vector<V> chartLight(w * h);
    for (int j = 0; j < h; j++)
      for (int i = 0; i < w; i++) {
        V p = o + u * (clamp(float(i), .16f, w - 1.16f) / (w - 1)) +
              v * (clamp(float(j), .16f, h - 1.16f) / (h - 1));
        chartLight[i + j * w] = light(p + n * .006f, n, t, b, samples);
      }
    for (int j = -1; j <= h; j++)
      for (int i = -1; i <= w; i++) {
        V c = {};
        for (int dy = -1; dy <= 1; dy++)
          for (int dx = -1; dx <= 1; dx++) {
            auto l = chartLight[clamp(j + dy, 0, h - 1) * w +
                                clamp(i + dx, 0, w - 1)];
            c = c + l * ((dx == 0 ? 2.f : 1.f) * (dy == 0 ? 2.f : 1.f) / 16.f);
          }
        int k = ((y + j) * atlasSize + x + i) * 3;
        for (float f : {c.x, c.y, c.z})
          rgb[k++] = min(255.f, 127.5f * sqrtf(f) + .5f);
      }
  }
  fwrite(rgb, 1, sizeof(rgb), stdout);
  rtcReleaseScene(scene);
  rtcReleaseDevice(device);
}
