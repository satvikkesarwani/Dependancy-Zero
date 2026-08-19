from itertools import combinations, product
from pathlib import Path


PARAMETERS = {
    "Reachability": ["REACHABLE", "POTENTIALLY_REACHABLE", "UNREACHABLE", "UNKNOWN"],
    "RuntimeEvidence": ["OBSERVED", "NOT_OBSERVED", "NOT_AVAILABLE", "FAILED"],
    "CandidateVersion": ["EXISTS", "MISSING"],
    "GraphResolution": ["RESOLVES", "CONFLICTS"],
    "Lockfile": ["VALID", "INVALID"],
    "VulnerabilityState": ["RESOLVED", "AFFECTED"],
    "Tests": ["PASS", "FAIL"],
    "Policy": ["PASS", "FAIL"],
    "HumanDecision": ["APPROVE", "REJECT", "REQUEST_ANOTHER_CANDIDATE"],
}


def valid(case: dict[str, str]) -> bool:
    failed_gate = any([
        case["CandidateVersion"] == "MISSING",
        case["GraphResolution"] == "CONFLICTS",
        case["Lockfile"] == "INVALID",
        case["VulnerabilityState"] == "AFFECTED",
        case["Tests"] == "FAIL",
        case["Policy"] == "FAIL",
    ])
    return not (failed_gate and case["HumanDecision"] == "APPROVE")


def expected(case: dict[str, str]) -> str:
    if case["HumanDecision"] == "REQUEST_ANOTHER_CANDIDATE":
        return "Record review request; keep delivery blocked."
    if case["HumanDecision"] == "REJECT":
        return "Record rejection with reason; keep delivery blocked."
    return "Record approval and allow verified delivery only after every deterministic gate passes."


def main() -> None:
    names = list(PARAMETERS)
    candidates = [dict(zip(names, values)) for values in product(*(PARAMETERS[name] for name in names))]
    candidates = [case for case in candidates if valid(case)]
    universe = set()
    for case in candidates:
        for first, second in combinations(names, 2):
            universe.add((first, case[first], second, case[second]))
    selected = []
    while universe:
        best = max(candidates, key=lambda case: sum((first, case[first], second, case[second]) in universe for first, second in combinations(names, 2)))
        coverage = {(first, best[first], second, best[second]) for first, second in combinations(names, 2)}
        if not coverage & universe:
            break
        selected.append(best)
        universe -= coverage
    lines = ["# DependencyZero Pairwise Remediation Coverage", "", "The model in `remediation-workflow.pict` is executed here with a deterministic greedy pairwise generator because the local `pypict` package could not be built in this environment. Constraints match the product guard: an approval is invalid whenever any deterministic validation prerequisite fails.", "", "| # | " + " | ".join(names) + " | Expected result |", "|" + "---|" * (len(names) + 2)]
    for index, case in enumerate(selected, 1):
        lines.append("| " + str(index) + " | " + " | ".join(case[name] for name in names) + " | " + expected(case) + " |")
    lines.extend(["", f"**Coverage:** {len(selected)} valid pairwise cases; all feasible value pairs are represented."])
    Path("tests/pairwise/remediation-workflow-cases.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"Generated {len(selected)} pairwise cases")


if __name__ == "__main__":
    main()
