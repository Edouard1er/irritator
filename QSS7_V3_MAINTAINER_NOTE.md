# QSS3 external transitions can lose a quantization deadline

The QSS3 external transition solves the two quantum-boundary equations. Close to a boundary, a small, well-conditioned positive crossing can round to a negative value in either analytic cubic branch. The scheduler then drops a deadline. A scaled solver restores those relative durations in the monotone case. The implementation described here is experimental. It also exposes range limits in the integrator’s subsequent polynomial evaluation and changes two existing trajectory baselines.

## Minimal reproductions

For a positive cubic coefficient, write the boundary polynomial as `s³ + a·s² + b·s + c`. These coefficients are the binary64 values sent to the historical solver. In the first two rows, the opposite quantum boundary has no positive root.

| Branch or defect | `a`, `b`, `c` in hexadecimal | Relevant root and observed outcome |
| --- | --- | --- |
| Three real roots | `0x1.1ec61673fcc36p+5`, `0x1.4e0e7d611d9abp+7`, `-0x1.693a95dc36083p-45` | Small positive root near `2.40106e-16`. MSVC evaluates it as `-0x1p-48`. The final translation by `a/3` cancels the computed leading digits. |
| Cardano | `0x1.e59bcc911d581p+4`, `0x1.39d6e9bc962e9p+8`, `-0x1.0c770e954498bp-43` | Small positive root near `3.79841e-16`. MSVC evaluates it as `-0x1.52p-42`. The small radicand and the final root translation both lose precision. |
| Unsafe fixed iteration fallback | `0x1.cp-2`, `0x1p-600`, `-0x1p-100` | The root lies in `(2^-50,2^-49)`. A prototype with upper bound `-c/b=2^500` accepts an infinite Horner value and returns `2^444` after 56 bisections. |

The last case uses `X=q=0`, `dQ=2^-100` and the derivative message `(2^-600, 0.875, 3)` in the real native `external()` entry point. The baseline loses the deadline in all three cases. The two tiny restored durations from the first two rows were also consumed by the coordinator, with one quantized output followed by a valid next deadline. In the Cardano case the next duration is the unique solution of the cubic-only equation after `q=X`, with that root verified independently. [Reproduction commands](build-qss7-v3/REPRODUCE.md) · [Exact oracle intervals](build-qss7-v3/witness-roots.json)

## Proposed numerical approach and contract

Let `p=|pu|>0`. Orient the continuous-minus-quantized error by the sign of `pu`. For a finite, strictly interior state with oriented coefficients `a₀≥0` and `b₀≥0`, the relevant equation is `p·s³ + 3a₀·s² + 3b₀·s = 3g`, where `g>0` is the directly formed finite gap to the outgoing boundary. The other boundary is unreachable. The left-hand side grows strictly, and its relative inverse condition number is at most one.

The proposed solver avoids monic normalization. It scales finite mantissa products to a common binary exponent and checks the sign against a rounding envelope. With round-to-nearest binary64 and gradual underflow, the search either certifies a small relative error or reaches adjacent representable durations. The positive binary64 encoding gives a bounded search even across hundreds of exponent steps. The prototype preserves a historical finite result when its residual passes the same test. Values below the positive range and uncertain endpoint signs are reported separately by the helper. Exact contacts, mixed signs, lower degree and nonfinite input are useful controls and retain the existing path.

An independent exact-integer dyadic oracle evaluates signs, isolates adjacent floats and uses a Sturm chain to count roots outside the monotone family. It verified the three witnesses and a deterministic set of 10,820 coefficient and transition cases under MSVC 19.52 x64. The largest relative error outside an adjacent-float bracket was `1.975e-15`. MSVC with contraction enabled produced the same acceptance results. The complete engine CTest suite passed. Two graph tests changed their recorded trajectory error values and are retained as regression failures. [Experimental patch](build-qss7-v3/qss7-v3-experiment.patch) · [Numerical results](build-qss7-v3/roots-precise.json)

## Limits that block merging

The native `internal()` path forms `sigma²` and `sigma³` before multiplying by the derivative coefficient. With `dQ=2^k`, `pu=3·2^(-2k)` and the other terms zero, the exact duration and continuous increment both equal `2^k`. At `k=-400`, the candidate schedules the finite crossing and the internal update yields zero. At `k=400`, it schedules the finite crossing and the internal update yields infinity. The experiment isolates these limits from deadline calculation.

Separately, at `t=2^53` and `sigma=1`, both `t+sigma` and `t+1` round to `t`. The existing `nextafter(t,t+1)` rule therefore leaves the absolute date unchanged. A general scheduling change would affect how same-date DEVS bags interact. Legitimate zero-duration transitions need to keep their behavior. [Range and scheduling traces](build-qss7-v3/witness-v3.log)
