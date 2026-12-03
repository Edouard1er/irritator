# QSS-7 v4 · A localized QSS3 experiment

The P2/E3 prototype restores missing QSS3 deadlines in the oriented, strictly monotone cubic case. It passes the three original deadline-loss witnesses, the two extreme native consumption witnesses, and the 22 graph tests with their existing baselines. The prototype and its evidence live in an isolated bench.

## Loss of a positive root

The analytical cubic branches can lose a small positive root through cancellation in the final translation. Monic normalization can also collapse an intermediate result into zero or NaN. P2 preserves every positive finite historical duration. After an unusable historical result, it checks that the error is strictly inside the quantum and that the oriented cubic, quadratic and linear coefficients are finite with `p>0`, `a≥0`, `b≥0`. The positive root of `p·s³/3 + a·s² + b·s = gap` is unique. Exact contact, an initial zero advance and mixed signs do not qualify. The scaled residual and binary64 bracket logic come from v3. An undecidable sign at either range endpoint has a diagnostic.

In the 564 native external-transition inputs, P2 restored 248 durations and kept 51 finite values that missed the inherited oracle tolerance. The two 6D regressions in v3 started when it replaced finite durations on `root/C1/B` and `root/C2/B`. The exact oracle confirmed that v3 improved the relative root error at both points. The replacement shifted the first differing scheduled date and subsequently changed derivative bags. Both P2 variants pass the original 6D checks.

## Evaluation of the continuous and quantized polynomials

`physical_output()` and `internal()` used explicit powers. For `s=dQ=2^k`, `pu=3·2^(-2k)` and other coefficients zero, they could lose the term or overflow before multiplication by `pu`. The physical runner reproduces both at `k=±400` under P1 and P2/E0. P2/E3 emits a finite jet, updates the state and schedules the next event in both cases. The observation path had a different multiplication order. Its value was already finite in these particular witnesses.

E3 keeps the original operation order when `s=0` or `2^-128≤|s|≤2^128` and every nonzero derivative coefficient is within `[2^-256,2^256]` in magnitude. Those bounds protect the products and powers against intermediate exponent loss. The other finite inputs use mantissas and exponents, including the quantized shift in `external()` and the cubic duration after a scaled internal update. Individual mantissa products and sums still round. Seven synthetic quantized shifts within the ordinary exponent bounds reproduce an existing cancellation into zero. General cancellation, correct rounding for every signed polynomial, and resampling outside the QSS3 atom remain outside the guarantee.

## Absolute time

For a duration restored by P2, the native transition requires `date + duration` to be finite and strictly greater than `date` before accepting it. The date uses the usual binary64 rounding. Output and internal evolution consume the stored relative duration. The method diagnoses absorption and overflow for the restored path. Legitimate zero-duration transitions keep the native calendar semantics. Existing time conversion outside the experimental domain still exhibits the `t=2^53` limit. The change does not address scheduler-wide representability or simultaneous bag ordering.

At `t=2^-348`, the calendar witness restores a duration of three quarters of an ULP and schedules a full ULP of elapsed time. The left observation is `2^-400`, while the internal transition advances the state by about `(27/64)·2^-400`. This mismatch, which still passes the prototype's progression check, blocks a production proposal. [Calendar witness](build-qss7-v4/calendar-probe.log)

The qualification report records the experimental decision and reproducible evidence. The candidate patch is scoped to the isolated copies of two headers. [Qualification report](QSS7_V4_QUALIFICATION.md) · [Candidate patch](scripts/qss7/qss7-p2-e3.patch)
