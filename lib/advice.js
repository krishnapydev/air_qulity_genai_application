const commuteAdvice = {
  transit: {
    routine: "Take public transit for your regular commute, and walk or cycle for short, safer trips when air quality allows.",
    impact: "Replacing a solo car journey reduces tailpipe emissions per traveler on that trip. The exact effect on neighborhood air depends on traffic and the energy used by transit."
  },
  walk: {
    routine: "Walk or cycle for nearby errands on cleaner-air days; combine farther errands into one trip or use public transit.",
    impact: "Fewer short car journeys mean less fuel burned and less exhaust released near homes and schools."
  },
  carpool: {
    routine: "Share rides for school and work, agree on one pickup route, and avoid idling while waiting.",
    impact: "Sharing a vehicle can reduce the number of cars making the same journey; switching off a parked engine avoids unnecessary exhaust."
  },
  car: {
    routine: "Combine errands, keep tires maintained, avoid rapid acceleration, and choose transit or a shared ride when practical.",
    impact: "Fewer and more efficient car trips reduce fuel use and tailpipe pollution, though the benefit depends on the vehicle and route."
  }
};

function createAdvice(profile) {
  const commute = commuteAdvice[profile.commute] || commuteAdvice.transit;
  const homeAdvice = profile.home === "filter"
    ? "Run a correctly sized HEPA air cleaner in the room where your family spends the most time; keep doors and windows closed during outdoor pollution peaks, and replace filters as directed."
    : "Check your local air-quality advisory before opening windows. On polluted or smoky days, keep windows closed, reduce indoor particle sources, and ventilate when outdoor air improves.";
  const householdAdvice = profile.household === "sensitive"
    ? "Plan outdoor activity for cleaner-air periods and follow local health guidance. If someone has symptoms or a respiratory condition, contact a healthcare professional for personal advice."
    : "Move strenuous outdoor activity to a cleaner-air time or indoors when local advisories indicate unhealthy air.";

  return {
    greeting: `A practical plan for ${profile.location.trim() || "your area"}`,
    summary: `Based on your ${profile.commute} commute and ${profile.home === "filter" ? "air-filtered" : "window-managed"} home, start with these manageable steps.`,
    sections: [
      {
        title: "Lower-emission daily routine",
        items: [
          { action: commute.routine, impact: commute.impact },
          {
            action: "Avoid unnecessary engine idling at school, work, and pickup points.",
            impact: "A switched-off engine produces no tailpipe exhaust while waiting."
          }
        ]
      },
      {
        title: "Cleaner air indoors",
        items: [
          {
            action: homeAdvice,
            impact: "Reducing outdoor-particle entry and filtering indoor particles can improve air in the room; it does not lower pollution outdoors."
          },
          {
            action: "Avoid smoking, candles, incense, and high-heat cooking without a vent that exhausts outdoors; use the kitchen exhaust fan when cooking.",
            impact: "These steps limit particles created inside the home rather than adding to indoor pollution."
          }
        ]
      },
      {
        title: "A plan for your household",
        items: [
          {
            action: householdAdvice,
            impact: "Choosing a cleaner-air time reduces the amount of polluted outdoor air encountered during activity."
          },
          {
            action: "For repeat trips, try a shared school run, a transit pass, or an electric option where it is practical and powered by cleaner electricity.",
            impact: "These alternatives can reduce exhaust from routine trips; lifecycle and local-grid impacts vary."
          }
        ]
      }
    ],
    note: "This is general guidance, not a live air-quality reading or medical advice. Check your local air-quality service and follow local health advisories. Exact pollution and health impacts vary by place and conditions."
  };
}

module.exports = { createAdvice };
