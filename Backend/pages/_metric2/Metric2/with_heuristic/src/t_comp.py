import argparse, sys

import time

import pandas as pd

from pddl.logic import Predicate, constants, variables
from pddl.core import Domain, Problem, Action, Requirements
from pddl.formatter import domain_to_string, problem_to_string
from pddl import parse_domain, parse_problem

from pddl.logic.effects import When, AndEffect
from pddl.logic.base import Not, And

from pddl.logic.terms import Constant, Variable

import copy
import random
import os
import itertools

import fnmatch
import re

import pickle





# Create an argument parser
parser = argparse.ArgumentParser(description='Script to process input paths')

# Add arguments for the paths
parser.add_argument('-d', '--domain', help='Path to init domain file')
parser.add_argument('-i', '--problem', help='Path to init problem file')
parser.add_argument('-s', '--seed_no', help='Random seed no')
parser.add_argument('-r', '--running_exp', action='store_true', help='Set this flag to indicate running_exp')



# Parse the command-line arguments
args = parser.parse_args()

# Assign the paths to variables
path_to_domain = args.domain
path_to_problem = args.problem
seed_no = args.seed_no




list_of_not_init_actions = ["attacker-compromised-admin-server",
"attacker-compromised-admin-server-via-dns-server",
"attacker-compromised-admin-server-via-ftp-server",
"attacker-compromised-admin-server-via-web-server",
"attacker-compromised-ftp-server",
"attacker-compromised-database-server-via-dns",
"attacker-compromised-dns-server",
"attacker-compromises-database-server",
"attacker-compromises-database-server-using-ssrf",
"attacker-compromises-database-server-using-malicious-sql",
"attacker-execute-code-to-compromise-web-server",
"reached_goal_compromised-admin-server",
"reached_goal_compromised-dns-server",
"reached_goal_compromised-ftp-server",
"reached_goal_compromised-sql-server",
"reached_goal_compromised-web-server"]





domain_file_path = path_to_domain
problem_file_path = path_to_problem

init_domain = parse_domain(domain_file_path)
init_problem = parse_problem(problem_file_path)

init_pred_list = list(init_domain.predicates)
new_pred_list = [Predicate("init_change_mode"),Predicate("act_mode")]

new_init_pred_list = init_pred_list + new_pred_list

flip_act = Action(
    "flip",
    parameters = (),
    precondition = And(Predicate("init_change_mode")  ),
    effect = AndEffect(Predicate("act_mode"), ~Predicate("init_change_mode"))
)

init_action_list = list(init_domain.actions)
sorted_action_list = sorted(init_action_list, key=lambda action: action.name)


if not args.running_exp:
    filtered_action_list = [action for action in sorted_action_list if action.name not in list_of_not_init_actions]

    # Further filtering the filtered_action_list
    filtered_action_list = [action for action in filtered_action_list if not any(isinstance(operand, Not) for operand in action.effect._operands)]

    
    random_init_chng_act_list = []

    seed = seed_no

    random.seed(seed)
    # Excluding the last 5 actions and picking 3 actions randomly
    selected_actions = random.sample(filtered_action_list, 3)
    random_init_chng_act_list.extend(selected_actions)


else:
    # manual init change action names
    # given_init_chng_act_names = ["attacker-connected-to-web-server-exploits-cve-2015-1635",
    #                     "attacker-connected-to-dns-server-to-exploit-cve-2017-14491",
    #                      "attacker-moves-to-admin-server-exploits-cve-2009-0241",
    #                       "attacker-moves-to-admin-server-exploits-cve-2022-37835" ]
    given_init_chng_act_names =           ["attacker-moves-to-admin-server-exploits-cve-2022-37835",
                        "attacker-connected-to-dns-server-to-exploit-cve-2017-14491",
                         "attacker-moves-to-admin-server-exploits-cve-2009-0241" ]
    # Create a new list to store matching actions
    matching_actions = []
    # Iterate over the sorted_action_list and check if the name of each action is in names_of_actions
    for action in sorted_action_list:
        if action.name in given_init_chng_act_names: 
            matching_actions.append(action)

    random_init_chng_act_list = matching_actions

merged_init_chng_act_list =[]

for an_act in random_init_chng_act_list:

    an_act_effect = copy.deepcopy(an_act.effect)
    an_act_para = copy.deepcopy(an_act.parameters)
    act = Action(
            "init_change_"+an_act.name,
            parameters = an_act_para,
            precondition = Predicate("init_change_mode"),
            effect = an_act_effect
    )

    merged_init_chng_act_list.append(act)

for an_act in init_action_list:
    
    if type(an_act.precondition) == Predicate:
        an_act._precondition = And(an_act.precondition, Predicate("act_mode"))
    else:
        an_act._precondition._operands = an_act._precondition._operands + [Predicate("act_mode")]

## Create Merged Domain
compiled_domain = Domain("compiled_domain",
       requirements=init_domain.requirements,
       types=init_domain.types,
    #    constants=human_domain.constants,
       predicates=new_init_pred_list,
       actions=init_action_list +merged_init_chng_act_list + [flip_act])


#make everything lower case
string_domain = domain_to_string(compiled_domain).lower()

#File writer
with open("comp_domain.pddl", "w") as text_file:
    text_file.write(string_domain)

## Create Merged Problem
compiled_problem = Problem("compiled_problem",
        domain=compiled_domain,
        # requirements=human_domain.requirements,
        objects=init_problem.objects,
        init=list(init_problem.init)+[Predicate("init_change_mode")],
        goal=init_problem.goal
)

problem_string = problem_to_string(compiled_problem).lower()

with open("comp_problem.pddl", "w") as text_file:
    text_file.write(problem_string)