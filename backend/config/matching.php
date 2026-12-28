<?php

/*
| CV matching (blueprint §12): score = 0.50 skills + 0.20 experience + 0.15 contract + 0.15 location.
| Every part is 0 to 100. The preferences below describe the person looking for a job: edit them to
| match yours, then analyse the CV again (or run "Calculate match" on a job).
*/
return [
    'weights' => ['skills' => 0.50, 'experience' => 0.20, 'contract' => 0.15, 'location' => 0.15],

    // A junior profile looking for a permanent contract.
    'experience' => ['internship' => 70, 'junior' => 100, 'mid' => 75, 'senior' => 35],
    'contract' => ['CDI' => 100, 'CDD' => 70, 'internship' => 70, 'freelance' => 40],

    // Remote jobs always score 100 for location.
    'preferred_cities' => ['Rabat', 'Casablanca'],
    'location' => ['remote' => 100, 'preferred' => 90, 'other' => 50],

    // Used when the advert doesn't say.
    'unknown' => ['skills' => 50, 'experience' => 75, 'contract' => 70],

    // "Recommended for you" on the CV page starts at this score.
    'recommended_from' => 60,

    // Other spellings of a skill in CVs. Keys are names in the skills table.
    'aliases' => [
        'REST APIs' => ['rest api', 'api rest', 'apis rest', 'restful'],
        'Node.js' => ['nodejs', 'node js'],
        'PostgreSQL' => ['postgres'],
        'Kubernetes' => ['k8s'],
        'Spring Boot' => ['springboot'],
        'Power BI' => ['powerbi'],
        'CI/CD' => ['ci cd', 'cicd'],
        'C#' => ['csharp', 'c sharp'],
        '.NET' => ['dotnet', 'asp.net'],
        'Networking' => ['reseau', 'reseaux', 'network'],
        'Microservices' => ['microservice', 'micro-services'],
        'SCSS' => ['sass'],
    ],
];
