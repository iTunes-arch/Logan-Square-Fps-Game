// Seamless pressed-metal micro normals (RG), finish variation (B).
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <random>
constexpr int W = 512;
float a[W][W];
float get(int x, int y) { return a[(x + W) % W][(y + W) % W]; }
int main() {
  std::mt19937 rng(633);
  std::normal_distribution<float> n;
  for (int i = 0; i < W; i++) {
    float grain = n(rng);
    for (int j = 0; j < W; j++) {
      grain = .97 * grain + .15 * n(rng);
      a[j][i] = .30 * grain + .19 * n(rng) +
                .14 * sin((i * 2 + j) * 6.2831853 / W) +
                .18 * cos((j - 3 * i) * 6.2831853 / W);
    }
  }
  for (int i = 0; i < 1111; i++) {
    int x = rng() % W, y = rng() % W;
    float dx = n(rng), dy = n(rng), val = n(rng) * .8;
    for (int j = 0; j < 27; j++)
      a[(x + int(j * dx) + W) % W][(y + int(j * dy) + W) % W] +=
          val * sin(j * .116);
  }
  for (int y = 0; y < W; y++)
    for (int x = 0; x < W; x++)
      for (float v : {get(x - 1, y) - get(x + 1, y),
                      get(x, y - 1) - get(x, y + 1), get(x, y)})
        putchar(std::clamp(int(128 + 82 * v), 0, 255));
}
