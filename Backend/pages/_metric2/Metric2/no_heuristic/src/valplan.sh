#!/bin/bash

# path to fast downward #
#VAL_PATH=$(locate VAL/validate|head -n 1)
VAL_PATH="../../../../../VAL/build/macos64/Release/bin/Validate"
# validate plan given domain and problem
#output=$(${VAL_PATH} $1 $2 $3 | grep "Successful plans:"|wc -l)
out=$VAL_PATH -vv $1 $2 $3 
print(out)

#if [ ${output} -gt 0 ]; then
#    echo "True"
#else
#    echo "False"
#fi
