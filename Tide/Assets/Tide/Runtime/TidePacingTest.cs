#if UNITY_EDITOR
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void VerifyPacing()
        {
            Verify(Checking && field != null && field == hub && page == Page.Title,
                "pacing requires the batch survey title");
            Verify(Application.targetFrameRate > 0 && frameTimes == null,
                "pacing requires the standard batch cap and its own timing window");

            int normalCap = frameCap;
            var originalWindow = window;
            var floor = new GameObject("QA pacing floor") { layer = 8 };
            var origin = new Vector3(400, 80, -160);
            floor.transform.position = origin - Up * .1f;
            floor.AddComponent<BoxCollider>().size = new Vector3(24, .2f, 24);
            foreach (float height in new[] { 1.5f, 5f })
            {
                var ledge = floor.AddComponent<BoxCollider>();
                ledge.center = new Vector3(height > 2 ? 6 : -6, height, 0);
                ledge.size = new Vector3(2, .2f, 2);
            }
            Physics.SyncTransforms();

            try
            {
                saveAllowed = false;
                Begin();
                var post = field.foes.Find(foe => foe.post);
                Verify(post != null && Ground(origin, .4f, .5f, out float floorY) &&
                    Abs(floorY - origin.y) < .001f, "pacing floor and training post");

                float[] reference = null;
                foreach (int hz in new[] { 60, 30, 120 })
                {
                    // Select the visual branch without requesting a platform frame rate.
                    frameCap = hz;
                    window = new FrameWindow();
                    var counter = window;
                    float dt = 1f / hz;
                    int inputFrames = 0;
                    void Run(int steps, System.Action<int, int> observe = null)
                    {
                        int start = counter.logicSteps;
                        float elapsed = worldTime;
                        Verify(steps * hz % 60 == 0 && Abs(debt) < .00001f, $"pacing {hz} aligned start");
                        for (int i = 1; i <= steps * hz / 60; ++i)
                        {
                            PlayFrame(dt, false);
                            inputFrames++;
                            int advanced = i * 60 / hz;
                            Verify(page == Page.Play && !loading && window == counter &&
                                counter.logicSteps - start == advanced, $"pacing {hz} frame {inputFrames} steps");
                            observe?.Invoke(i, advanced);
                        }
                        Verify(Abs(worldTime - elapsed - steps / 60f) < .002f,
                            $"pacing {hz} simulated time");
                    }

                    Calm();
                    Guard();
                    ResetTrail();
                    float[] distance = new float[3];
                    float[] expected = { 1.57f, 3.082f, 5.754f };
                    for (int gait = 0; gait < distance.Length; ++gait)
                    {
                        ResetPlace(origin, 0);
                        walking = gait == 0;
                        heldSprint = gait == 2;
                        move = Vector2.up;
                        Run(60);
                        distance[gait] = pos.z - origin.z;
                        Verify(grounded && Abs(pos.x - origin.x) < .001f &&
                            Abs(distance[gait] - expected[gait]) < .005f,
                            $"pacing {hz} gait {gait} distance {distance[gait]:F5}");
                    }

                    ResetPlace(origin, 0);
                    move = Vector2.zero;
                    heldSprint = walking = false;
                    Dispatch(Key.Jump, 0);
                    Vector3 jumpStart = pos;
                    float apex = 0;
                    int landedBy = 0;
                    Run(60, (frame, step) =>
                    {
                        Verify(!gliding&&!GlidePrimed&&!wings.Visible,$"pacing {hz} level jump stays folded");
                        if (hz == 120 && frame == 1)
                            Verify(tapJump && grounded && pos == jumpStart, "pacing 120 retains jump on half step");
                        if (step == 0 || step % 2 != 0) return;
                        apex = Max(apex, pos.y - origin.y);
                        if (step == 2) Verify(!grounded && !tapJump && apex > .17f, $"pacing {hz} takeoff");
                        if (grounded && landedBy == 0) landedBy = step;
                    });
                    Verify(landedBy == 44 && Abs(apex - 1.194f) < .012f && grounded &&
                        Abs(pos.y - origin.y) < .001f, $"pacing {hz} jump apex={apex:F5} landedBy={landedBy}");

                    // Walk off two ledges using the same input. Keep the
                    // high ledge's second press across the 120 Hz half-step.
                    foreach (bool high in new[] { false, true })
                    {
                        ResetPlace(origin + new Vector3(high ? 6 : -6, high ? 5 : 1.5f, .7f), 0);
                        move = Vector2.up;
                        Run(16);
                        Verify(!grounded && vertical < 0 && !wings.Visible, $"pacing {hz} free fall");
                        Dispatch(Key.Jump, 0);
                        Run(8);
                        Verify(!gliding && !wings.Visible && GlidePrimed == high, $"pacing {hz} first tap high={high}");
                        Dispatch(Key.Jump, 0);
                        Run(2);
                        Verify(!GlidePrimed && gliding == high && wings.Visible == high, $"pacing {hz} double tap high={high}");
                        if (high) Dispatch(Key.Jump, 0);
                        Run(50);
                        Verify(grounded && !gliding && !wings.Visible && Abs(pos.y - origin.y) < .001f,
                            $"pacing {hz} ledge landing high={high}");
                    }

                    ResetPlace(origin + new Vector3(-6, 1.5f, .7f), 0);
                    move = Vector2.up;
                    Dispatch(Key.Jump, 0);
                    Run(24);
                    Verify(pos.y - origin.y > 2 && vertical < 0, $"pacing {hz} short ledge jump apex");
                    Dispatch(Key.Jump, 0);
                    Run(6);
                    Verify(!GlidePrimed && !wings.Visible, $"pacing {hz} jump height excluded from drop");
                    Dispatch(Key.Jump, 0);
                    Run(4);
                    Verify(!gliding && !wings.Visible, $"pacing {hz} short ledge double tap");
                    Run(30);
                    Verify(grounded && Abs(pos.y - origin.y) < .001f, $"pacing {hz} short ledge jump landing");

                    ResetPlace(origin, 350);
                    cameraYaw = camYaw = 10;
                    move = Vector2.up;
                    int midpoints = 0;
                    Run(24, (frame, step) =>
                    {
                        // Exact input cadence gives only phase 0 or 1/2 at 120.
                        // Watch the actual pivot consumed by the character and camera.
                        float fraction = hz == 120 ? (frame % 2 == 0 ? 0 : .5f) : 1;
                        var expectedPosition = previousPos + (pos - previousPos) * fraction;
                        float expectedYaw = previousYaw + DeltaAngle(previousYaw, yaw) * fraction;
                        Verify(Vector3.Distance(pivot.position, expectedPosition) < .0001f &&
                            Abs(DeltaAngle(pivot.eulerAngles.y, expectedYaw)) < .01f,
                            $"pacing {hz} render transform at frame {frame}");
                        if (fraction == .5f && Vector3.Distance(previousPos, pos) > .001f) midpoints++;
                    });
                    Verify(midpoints == (hz == 120 ? 23 : 0), $"pacing {hz} moving midpoint count");

                    ResetPlace(origin, 0);
                    cameraYaw = 60f;
                    heldSprint = walking = false;
                    move = Vector2.up;
                    int orbitMidpoints = 0;
                    Run(30, (frame, step) =>
                    {
                        if (hz != 120 || frame < 3 || frame % 2 == 0) return;
                        float expectedOrbit = LerpAngle(priorAzimuth, camYaw, .5f);
                        Verify(Abs(DeltaAngle(cam.transform.eulerAngles.y, expectedOrbit)) < .02f,
                            $"pacing {hz} camera midpoint at frame {frame}");
                        if (Abs(DeltaAngle(priorAzimuth, camYaw)) > .01f) orbitMidpoints++;
                    });
                    Verify(hz != 120 || orbitMidpoints > 12, $"pacing {hz} visible orbit samples");
                    var turn = pos-origin;
                    Debug.Log(System.FormattableString.Invariant($"TIDE QA turn syntheticHz={hz} x={turn.x:F6} z={turn.z:F6} azimuth={camYaw:F6} orbitMidpoints={orbitMidpoints}"));

                    // The existing combat fixture places and faces a real training post.
                    // Its setup ticks are outside the measured frame sequence.
                    window = null;
                    CombatSetup(post, 21);
                    window = counter;
                    int hero = current;
                    long skillStart = combatStep;
                    int before = contactsLanded;
                    float health = post.hp;
                    Dispatch(Key.Skill, 0);
                    Run(60, (frame, step) =>
                    {
                        if (hz == 120 && frame == 1)
                            Verify(queued == 4 && act < 0 && coolE[hero] == 0,
                                "pacing 120 retains skill on half step");
                        if (step > 0 && step < 24)
                            Verify(post.hp == health && contactsLanded == before,
                                $"pacing {hz} skill windup step {step}");
                        if (step == 24)
                            Verify(post.hp < health && contactsLanded == before + 1 &&
                                contactStep - skillStart == 24, $"pacing {hz} skill contact");
                    });
                    float damage = health - post.hp;
                    float cooldown = coolE[hero];
                    Verify(act < 0 && contactsLanded == before + 1 &&
                        Abs(cooldown - (Hero.cooldown - 59f / 60)) < .002f,
                        $"pacing {hz} single contact and cooldown at one second");
                    Dispatch(Key.Skill, 0);
                    Run(2);
                    Verify(act < 0 && queued < 0 && contactsLanded == before + 1 &&
                        Abs(coolE[hero] - cooldown + 2f / 60) < .002f,
                        $"pacing {hz} early recast rejected");
                    int cooledBy = 62;
                    int limit = CeilToInt(Hero.cooldown * 60) + 4;
                    while (coolE[hero] > 0 && cooledBy < limit)
                    {
                        Run(2);
                        cooledBy += 2;
                    }
                    Verify(coolE[hero] == 0 && Abs((cooledBy - 1) / 60f - Hero.cooldown) <= 2.01f / 60,
                        $"pacing {hz} cooldown ends on time");
                    Dispatch(Key.Skill, 0);
                    Run(2);
                    Verify(act == 4 && coolE[hero] > 0 && contactsLanded == before + 1,
                        $"pacing {hz} recast after cooldown");

                    float[] result = { distance[0], distance[1], distance[2], apex, landedBy, damage, cooldown, cooledBy, turn.x, turn.z };
                    if (reference == null) reference = result;
                    else for (int i = 0; i < result.Length; ++i)
                        Verify(Abs(result[i] - reference[i]) < .001f, $"pacing {hz} comparison metric {i}");
                    Debug.Log(System.FormattableString.Invariant($"TIDE QA pacing syntheticHz={hz} inputFrames={inputFrames} logicSteps={counter.logicSteps} walk={distance[0]:F4} run={distance[1]:F4} sprint={distance[2]:F4} apex={apex:F4} landingByStep={landedBy} contactStep=24 damage={damage:F4} cooldownAt1s={cooldown:F4} cooledByStep={cooledBy} midpoints={midpoints}"));
                }
            }
            finally
            {
                frameCap = normalCap;
                window = originalWindow;
                floor.SetActive(false);
                Destroy(floor);
            }
        }
    }
}
#endif
